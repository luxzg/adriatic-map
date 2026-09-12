import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtemp, mkdir, copyFile, writeFile, rm, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";

for (const scenario of ["success", "scanner-offline", "npm-advisory"]) {
  test(`security gate: ${scenario}`, async () => {
    const fixture = await mkdtemp(join(tmpdir(), "adriatic-tooling-test-"));
    try {
      await mkdir(join(fixture, "scripts"));
      await mkdir(join(fixture, "bin"));
      await copyFile("scripts/security-check.sh", join(fixture, "scripts/security-check.sh"));
      for (const tool of ["go", "node", "npm", "scanner"]) {
        const body = `#!/bin/sh\nprintf '%s\\n' '${tool}' "$@"\n` +
          (tool === "scanner" ? `if [ "$1" != '-version' ]; then echo 'scan fixture'; exit ${scenario === "scanner-offline" ? 1 : 0}; fi\n` : "") +
          (tool === "npm" ? `if [ "$1" = 'audit' ]; then exit ${scenario === "npm-advisory" ? 1 : 0}; fi\n` : "");
        await writeFile(join(fixture, "bin", tool), body, { mode: 0o700 });
      }
      const result = spawnSync("sh", ["scripts/security-check.sh"], {
        cwd: fixture, encoding: "utf8", timeout: 10000,
        env: { ...process.env, PATH: `${join(fixture, "bin")}:${process.env.PATH}`, GOVULNCHECK: join(fixture, "bin/scanner") },
      });
      assert.equal(result.status, scenario === "success" ? 0 : 1, result.stderr);
      assert.match(result.stdout, /go-linux/);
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
