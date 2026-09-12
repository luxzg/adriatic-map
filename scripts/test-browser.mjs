// GPL-3.0-or-later. Own every test process; never attach to an existing service.
import { mkdir, readFile, realpath, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { join, resolve } from "node:path";
import { TestProcesses } from "./test-processes.mjs";

process.chdir(fileURLToPath(new URL("../", import.meta.url)));
const live = process.argv.includes("--live");
if (process.argv.slice(2).some((arg) => arg !== "--live")) {
  throw new Error("Usage: ./scripts/test-browser.sh [--live]");
}
const owned = new TestProcesses();
try {
  const output = await owned.buildDirectory();
  await mkdir(".build/browser", { recursive: true });
  if (await realpath(".build/browser") !== resolve(".build/browser")) throw new Error("Refusing symlinked browser artifact directory");
  await owned.run("./scripts/build-release.sh", ["--test-output", output]);
  const source = await readFile("cmd/adriatic-map/main.go", "utf8");
  const version = source.match(/const version = "([^"]+)"/)[1];
  for (const mode of live ? ["production"] : ["development", "production"]) {
    const server = await owned.server(mode === "development" ? "./scripts/run.sh" : join(output, "adriatic-map-linux-amd64"),
      ["-open=false", "-listen", "127.0.0.1:0"]);
    try {
      const health = await fetch(`${server.baseURL}healthz`, { signal: AbortSignal.timeout(5000) }).then((r) => r.json());
      if (health.status !== "ok" || health.version !== version || health.name !== "adriatic-map") {
        throw new Error(`Unexpected test deployment health: ${JSON.stringify(health)}`);
      }
      console.log(`${mode}: verified ${version} at ${server.baseURL}`);
      await owned.run(process.execPath, ["node_modules/@playwright/test/cli.js", "test"], {
        env: { ...process.env, ADRIATIC_TEST_URL: server.baseURL, ADRIATIC_TEST_MODE: mode, ADRIATIC_LIVE: live ? "1" : "0" },
      });
    } finally {
      await owned.stop(server);
      await writeFile(`.build/browser/${mode}-server.log`, server.log);
      console.log(`${mode}: test-owned server stopped`);
    }
  }
} finally {
  await owned.cleanup();
}
