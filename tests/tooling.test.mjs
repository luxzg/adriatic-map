import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtemp, mkdir, copyFile, writeFile, rm, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";

test("source runner picks the highest stable SDK compatible with the module minimum", async () => {
  const fixture = await mkdtemp(join(tmpdir(), "adriatic-go-sdk-test-"));
  try {
    await mkdir(join(fixture, "scripts"));
    for (const script of ["run.sh", "select-sdk.sh"]) {
      await copyFile(`scripts/${script}`, join(fixture, "scripts", script));
    }
    await writeFile(join(fixture, "go.mod"), "module example.test/map\n\ngo 1.26\n");
    const sdkRoot = join(fixture, "shared SDKs");
    const fallback = join(fixture, "bin");
    const stub = version => `#!/bin/sh\nprintf '%s\\n' '${version}' "$GOTOOLCHAIN" "$@"\n`;
    await mkdir(fallback);
    await writeFile(join(fallback, "go"), stub("PATH"), { mode: 0o700 });
    for (const version of ["1.26.11", "1.27.4", "1.27.10", "1.27.11", "1.28.0rc1"]) {
      const bin = join(sdkRoot, `go${version}`, "bin");
      await mkdir(bin, { recursive: true });
      await writeFile(join(bin, "go"), stub(version), { mode: 0o700 });
      if (version !== "1.27.11") await writeFile(join(bin, "gofmt"), "#!/bin/sh\n", { mode: 0o700 });
    }
    for (const [root, expected] of [[sdkRoot, "1.27.10"], [join(fixture, "absent"), "PATH"]]) {
      const result = spawnSync("sh", ["scripts/run.sh", "-version"], {
        cwd: fixture, encoding: "utf8", timeout: 10000,
        env: { ...process.env, ADRIATIC_GO_SDK_ROOT: root, PATH: `${fallback}:${process.env.PATH}` },
      });
      assert.equal(result.status, 0, result.stderr);
      assert.equal(result.stdout, `${expected}\nlocal\nrun\n./cmd/adriatic-map\n-version\n`);
    }
  } finally {
    await rm(fixture, { recursive: true, force: true });
  }
});

for (const scenario of ["success", "scanner-offline", "npm-advisory"]) {
  test(`security gate: ${scenario}`, async () => {
    const fixture = await mkdtemp(join(tmpdir(), "adriatic-tooling-test-"));
    try {
      await mkdir(join(fixture, "scripts"));
      await mkdir(join(fixture, "bin"));
      await copyFile("scripts/security-check.sh", join(fixture, "scripts/security-check.sh"));
      await copyFile("scripts/select-sdk.sh", join(fixture, "scripts/select-sdk.sh"));
      await copyFile("go.mod", join(fixture, "go.mod"));
      for (const tool of ["go", "node", "npm", "scanner"]) {
        const body = `#!/bin/sh\nprintf '%s\\n' '${tool}' "$@"\n` +
          (tool === "scanner" ? `if [ "$1" != '-version' ]; then echo 'scan fixture'; exit ${scenario === "scanner-offline" ? 1 : 0}; fi\n` : "") +
          (tool === "npm" ? `if [ "$1" = 'audit' ]; then exit ${scenario === "npm-advisory" ? 1 : 0}; fi\n` : "");
        await writeFile(join(fixture, "bin", tool), body, { mode: 0o700 });
      }
      const result = spawnSync("sh", ["scripts/security-check.sh"], {
        cwd: fixture, encoding: "utf8", timeout: 10000,
        env: {
          ...process.env, PATH: `${join(fixture, "bin")}:${process.env.PATH}`,
          ADRIATIC_GO_SDK_ROOT: join(fixture, "absent"), ADRIATIC_NODE_SDK_ROOT: join(fixture, "absent"),
          GOVULNCHECK: join(fixture, "bin/scanner"),
        },
      });
      assert.equal(result.status, scenario === "success" ? 0 : 1, result.stderr);
      assert.match(result.stdout, /go-linux/);
      assert.match(result.stdout, /go-linux-arm64/);
      assert.match(result.stdout, /go-windows/);
      assert.match(result.stdout, /--include=dev/);
      if (scenario !== "success") {
        assert.match(result.stderr, /NOT a clean result/);
        assert.doesNotMatch(result.stdout, /All scans completed successfully/);
      }
    } finally {
      await rm(fixture, { recursive: true, force: true });
    }
  });
}

test("vendored Leaflet matches official stable release SHA-256 hashes", async () => {
  // https://leafletjs.com/download.html, checked 2026-09-12; not an advisory scan.
  for (const [file, checksum] of Object.entries({
    "leaflet.js": "20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=",
    "leaflet.css": "p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=",
  })) {
    const content = await readFile(`web/vendor/leaflet/${file}`, "utf8");
    // The upstream stylesheet uses CRLF; Git stores this copy with LF endings.
    const upstream = file.endsWith(".css") ? content.replace(/\r?\n/g, "\r\n") : content.replace(/\r\n/g, "\n");
    assert.equal(createHash("sha256").update(upstream).digest("base64"), checksum);
  }
});

test("Playwright manifest and lockfile stay synchronized without runtime npm dependencies", async () => {
  const manifest = JSON.parse(await readFile("package.json", "utf8"));
  const lock = JSON.parse(await readFile("package-lock.json", "utf8"));
  assert.equal(manifest.private, true);
  assert.equal(manifest.dependencies, undefined);
  assert.deepEqual(manifest.devDependencies, lock.packages[""].devDependencies);
  assert.equal(manifest.devDependencies["@playwright/test"], lock.packages["node_modules/@playwright/test"].version);
});
