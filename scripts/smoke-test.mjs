// GPL-3.0-or-later. Build and serve only disposable, test-owned binaries.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { TestProcesses } from "./test-processes.mjs";

process.chdir(fileURLToPath(new URL("../", import.meta.url)));
if (process.argv.length !== 2) throw new Error("Usage: ./scripts/smoke-test.sh");
const owned = new TestProcesses();
try {
  const output = await owned.buildDirectory();
  await owned.run("./scripts/build-release.sh", ["--test-output", output]);
  const server = await owned.server(join(output, "adriatic-map-linux-amd64"), ["-open=false", "-listen", "127.0.0.1:0"]);
  const get = async (path) => {
    const response = await fetch(server.baseURL + path, { signal: AbortSignal.timeout(10000) });
    assert.equal(response.status, 200, path);
    return Buffer.from(await response.arrayBuffer());
  };
  const version = (await readFile("cmd/adriatic-map/main.go", "utf8")).match(/const version = "([^"]+)"/)[1];
  assert.deepEqual(JSON.parse(await get("healthz")), { name: "adriatic-map", status: "ok", version });
  assert.match((await get("")).toString(), /Informational visualization only\./);
  assert.equal(JSON.parse(await get("data/metadata.json")).generated, true);
  assert.equal(JSON.parse(await get("data/overlays.json")).default_nautical_miles, 6);
  assert.match((await get("data/NOTICE.md")).toString(), /ODbL 1\.0/);
  for (const distance of [1, 3, 6, 12, 20]) {
    const filename = `adriatic_${distance}nm.geojson`;
    assert.deepEqual(await get(`data/${filename}`), await readFile(`data/generated/${filename}`), filename);
  }
  console.log(`smoke test passed: ${version} at ${server.baseURL}`);
} finally {
  await owned.cleanup();
}
