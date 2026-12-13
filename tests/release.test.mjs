// Release helpers run only on disposable fixtures with fake external commands.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { copyFile, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

async function fixture(t) {
  const root = await mkdtemp(join(tmpdir(), "map release-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  for (const dir of ["scripts", "bin", "cmd/adriatic-map", "dist"]) {
    await mkdir(join(root, dir), { recursive: true });
  }
  for (const name of ["select-sdk.sh", "github-release.sh", "build-windows.ps1"]) {
    await copyFile(`scripts/${name}`, join(root, "scripts", name));
  }
  const stub = (tool, body) => writeFile(join(root, "bin", tool), "#!/bin/sh\nset -eu\n" + body, { mode: 0o700 });
  const env = { HOME: root, TMPDIR: root, PATH: `${root}/bin:/usr/bin:/bin` };
  return { root, stub, env };
}

test("release gate checks provenance, remote ownership, tag conflicts and asset digests", async (t) => {
  const { root, stub, env } = await fixture(t);
  const revision = "a".repeat(40);
  const files = ["adriatic-map-linux-amd64", "adriatic-map-linux-arm64", "adriatic-map-windows-amd64.exe"];
  const sum = (name, body) => createHash("sha256").update(body).digest("hex") + "  " + name + "\n";
  const manifest = files.map(file => sum(file, file)).join("");
  for (const file of files) await writeFile(join(root, "dist", file), file);
  await writeFile(join(root, "dist/SHA256SUMS"), manifest);
  await writeFile(join(root, "digests"), (manifest + sum("SHA256SUMS", manifest)).replace(/^(?=.)/gm, "sha256:"));
  await writeFile(join(root, "cmd/adriatic-map/main.go"), 'const version = "0.9.9"\n');
  await writeFile(join(root, "CHANGELOG.md"), "## 0.9.9 - fixture\nTest release.\n");
  await writeFile(join(root, "go.mod"), "module fixture\n\ngo 1.26\n");
  await stub("git", `
case "$1" in
  remote) echo git@github.com:luxzg/adriatic-map.git ;;
  branch) echo main ;;
  status) if [ "$CASE" = dirty ]; then echo modified; fi ;;
  rev-parse) echo ${revision} ;;
  *) exit 20 ;;
esac`);
  await stub("go", `
if [ "$1" = env ]; then echo go1.27.5; exit; fi
os=linux arch=amd64
case "$3" in *arm64) arch=arm64 ;; *.exe) os=windows ;; esac
if [ "$CASE" = wrong-target ]; then arch=other; fi
echo "fixture: go1.27.5"
echo "path github.com/luxzg/adriatic-map/cmd/adriatic-map"
echo "build vcs.revision=${revision}"
echo "build vcs.modified=false"
echo "build GOOS=$os"
echo "build GOARCH=$arch"
echo "build CGO_ENABLED=0"`);
  await stub("gh", `
echo "$*" >> calls
case "$1 $2" in
  "api "*/heads/main) if [ "$CASE" = behind ]; then echo older; else echo ${revision}; fi ;;
  "api "*/matching-refs/tags/v0.9.9)
    if [ "$CASE" = offline ]; then exit 5; fi
    if [ "$CASE" = conflict ]; then echo refs/tags/v0.9.9; fi ;;
  "api --method") [ "$3" = POST ] ;;
  "api "*/git/ref/tags/v0.9.9) if [ "$CASE" = conflict ]; then echo other; else echo ${revision}; fi ;;
  "release create") [ "$3" = v0.9.9 ] ;;
  "api "*/releases/tags/v0.9.9) if [ "$CASE" = corrupt ]; then echo mismatch; else cat digests; fi ;;
  *) exit 21 ;;
esac`);
  async function run(action, scenario, ok) {
    await writeFile(join(root, "calls"), "");
    const r = spawnSync("./scripts/github-release.sh", [action], {
      cwd: root, env: { ...env, CASE: scenario }, encoding: "utf8", timeout: 10000,
    });
    assert.equal(r.status, ok ? 0 : scenario === "offline" ? 5 : 1, r.stderr);
    return readFile(join(root, "calls"), "utf8");
  }
  assert.equal(await run("check", "clean", true), "");
  for (const scenario of ["dirty", "wrong-target", "behind", "conflict", "offline"]) {
    assert.doesNotMatch(await run("publish", scenario, false), /POST|release create/);
  }
  const published = await run("publish", "clean", true);
  assert.match(published, /POST .*ref=refs\/tags\/v0.9.9/);
  assert.match(published, /release create v0.9.9 .*--verify-tag/);
  assert.doesNotMatch(await run("verify", "clean", true), /POST|release create/);
  await run("verify", "corrupt", false);
  await writeFile(join(root, "dist", files[0]), "changed");
  assert.equal(await run("publish", "clean", false), "");
});

const pwsh = join(homedir(), "dev/powershell-tools/pwsh");
test("PowerShell builder anchors paths, selects x64 and refuses linked outputs",
  { skip: !existsSync(pwsh) && "Shared PowerShell unavailable" }, async (t) => {
    const { root, stub, env } = await fixture(t);
    await stub("go", `
[ "$PWD" = "$HOME" ] && [ "$GOOS/$GOARCH/$CGO_ENABLED" = windows/amd64/0 ] || exit 4
echo fixture > "$4"`);
    const run = () => spawnSync(pwsh, ["-NoProfile", "-NonInteractive", "-File", join(root, "scripts/build-windows.ps1")],
      { cwd: join(root, "scripts"), env, encoding: "utf8", timeout: 15000 });
    const file = join(root, "dist/adriatic-map-windows-amd64.exe");
    const first = run();
    assert.equal(first.status, 0, first.stderr);
    assert.equal(await readFile(file, "utf8"), "fixture\n");
    await rm(file);
    await symlink("missing", file);
    assert.match(run().stderr, /Refusing linked/);
    await rm(join(root, "dist"), { recursive: true });
    await symlink("bin", join(root, "dist"));
    assert.match(run().stderr, /Refusing linked/);
  });
