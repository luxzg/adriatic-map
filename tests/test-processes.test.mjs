import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtemp, mkdir, copyFile, writeFile, readFile, rm, access, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:http";
import { TestProcesses, assertClosed } from "../scripts/test-processes.mjs";

const serverFixture = resolve("tests/fixtures/process-server.mjs");

test("build test mode preserves release binaries and rejects path aliases", async () => {
  const root = await mkdtemp(join(tmpdir(), "adriatic-build-fixture-"));
  try {
    for (const path of ["scripts", "bin", "dist", ".build/test-build.fixture"]) await mkdir(join(root, path), { recursive: true });
    for (const script of ["build-release.sh", "select-sdk.sh"]) {
      await copyFile(`scripts/${script}`, join(root, "scripts", script));
    }
    await copyFile("go.mod", join(root, "go.mod"));
    await writeFile(join(root, "bin/go"), '#!/bin/sh\nif [ "$1" = build ]; then\nwhile [ "$1" != -o ]; do shift; done\nshift\nprintf "fixture build\\n" > "$1"\nfi\n', { mode: 0o700 });
    const outputs = ["adriatic-map-linux-amd64", "adriatic-map-linux-arm64", "adriatic-map-windows-amd64.exe"];
    for (const file of outputs) await writeFile(join(root, "dist", file), "user release sentinel");
    const build = (output) => spawnSync("sh", ["scripts/build-release.sh", "--test-output", output], {
      cwd: root, encoding: "utf8", timeout: 10000,
      env: {
        ...process.env, PATH: `${join(root, "bin")}:${process.env.PATH}`,
        ADRIATIC_GO_SDK_ROOT: join(root, "absent"),
      },
    });
    const output = join(root, ".build/test-build.fixture");
    const result = build(output);
    assert.equal(result.status, 0, result.stderr);
    for (const file of outputs) {
      assert.equal(await readFile(join(root, "dist", file), "utf8"), "user release sentinel");
      assert.equal(await readFile(join(output, file), "utf8"), "fixture build\n");
    }
    assert.match(await readFile(join(output, "SHA256SUMS"), "utf8"), /  adriatic-map-linux-arm64\n/);
    assert.equal(build(join(root, "dist")).status, 2);
    assert.equal(build(output).status, 2, "test builds must not overwrite existing artifacts");
    await symlink(join(root, "dist"), join(root, ".build/test-build.alias"));
    assert.equal(build(join(root, ".build/test-build.alias")).status, 2);
    assert.equal(build(`${output}/../test-build.fixture`).status, 2);
    for (const file of outputs) assert.equal(await readFile(join(root, "dist", file), "utf8"), "user release sentinel");
  } finally { await rm(root, { recursive: true }); }
});

test("failed spawn, failed command, early exit and readiness timeout clean owned resources", async () => {
  const owned = new TestProcesses();
  const directory = await owned.buildDirectory();
  try {
    await assert.rejects(owned.run(join(directory, "missing-command"), []), /ENOENT/);
    await assert.rejects(owned.run(process.execPath, [serverFixture, "exit"]), /failed \(7\)/);
    await assert.rejects(owned.server(process.execPath, [serverFixture, "exit"]), /Server exited/);
    await assert.rejects(owned.server(process.execPath, [serverFixture, "silent"], { timeoutMs: 200 }), /readiness timed out/);
    assert.equal(owned.children.size, 0);
  } finally { await owned.cleanup(); }
  await assert.rejects(access(directory), { code: "ENOENT" });
});

test("cleanup waits for in-flight directory allocation and rejects new work", async () => {
  const owned = new TestProcesses();
  const allocating = owned.buildDirectory();
  const outcome = allocating.catch((error) => error);
  await owned.cleanup();
  const result = await outcome;
  if (typeof result === "string") await assert.rejects(access(result), { code: "ENOENT" });
  else assert.match(result.message, /stopping/);
  assert.equal(owned.directories.size, 0);
  assert.throws(() => owned.start(process.execPath, []), /stopping/);
});

test("cleanup stops a server child even after its launcher exits", async () => {
  const owned = new TestProcesses();
  let baseURL;
  try {
    const launcher = owned.start(process.execPath, [serverFixture, "launcher"], { stdio: ["ignore", "pipe", "pipe"] });
    let output = "";
    launcher.stdout.on("data", (data) => { output += data; });
    await launcher.completion;
    baseURL = output.match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0];
    assert.ok(baseURL, output);
    launcher.baseURL = baseURL;
    assert.equal((await fetch(baseURL)).status, 200);
  } finally { await owned.cleanup(); }
  await assertClosed(baseURL);
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  test(`repeated ${signal} cleans owned server/build directory and preserves unrelated listener`, { timeout: 15000 }, async () => {
    const unrelated = createServer((_request, response) => response.end("unrelated sentinel"));
    unrelated.listen(0, "127.0.0.1");
    await once(unrelated, "listening");
    const owned = new TestProcesses();
    let fixture;
    try {
      const runner = owned.start(process.execPath, [resolve("tests/fixtures/process-runner.mjs")], { stdio: ["ignore", "pipe", "pipe", "ipc"] });
      const ready = once(runner, "message");
      const deadline = AbortSignal.timeout(10000);
      fixture = await Promise.race([
        ready.then(([value]) => value),
        runner.completion.then(() => { throw new Error("Fixture exited before ready"); }),
        new Promise((_, reject) => deadline.addEventListener("abort", () => reject(new Error("Fixture readiness timeout")), { once: true })),
      ]);
      assert.equal((await fetch(fixture.baseURL)).status, 200);
      const acknowledged = once(runner, "message");
      runner.kill(signal);
      assert.deepEqual((await acknowledged)[0], { signal });
      runner.kill(signal);
      const [code] = await runner.completion;
      assert.equal(code, signal === "SIGINT" ? 130 : 143);
      await assertClosed(fixture.baseURL);
      await assert.rejects(access(fixture.directory), { code: "ENOENT" });
      assert.equal(await fetch(`http://127.0.0.1:${unrelated.address().port}/`).then((r) => r.text()), "unrelated sentinel");
    } finally {
      await owned.cleanup();
      unrelated.closeAllConnections();
      await new Promise((resolveClose) => unrelated.close(resolveClose));
    }
  });
}
