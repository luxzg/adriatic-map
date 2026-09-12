// GPL-3.0-or-later. Own every test process; never attach to an existing service.
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { setTimeout as delay } from "node:timers/promises";

process.chdir(fileURLToPath(new URL("../", import.meta.url)));
if (process.platform !== "linux") {
  throw new Error("This process-group runner requires Linux; Windows runtime testing remains manual.");
}
const live = process.argv.includes("--live");
if (process.argv.slice(2).some((arg) => arg !== "--live")) {
  throw new Error("Usage: ./scripts/test-browser.sh [--live]");
}
const children = new Set();
function start(command, args, options = {}) {
  const child = spawn(command, args, { detached: true, stdio: "inherit", ...options });
  children.add(child);
  child.completion = once(child, "exit");
  // A failed spawn must be handled even while waiting for readiness.
  child.completion.catch(() => {});
  child.once("error", (error) => { child.spawnError = error; });
  return child;
}
async function stop(child) {
  if (!children.has(child)) return;
  if (child.pid) {
    try { process.kill(-child.pid, "SIGTERM"); } catch (error) {
      if (error.code !== "ESRCH") throw error;
    }
    const timeout = new AbortController();
    try {
      await Promise.race([child.completion.catch(() => {}), delay(6000, undefined, { signal: timeout.signal })]);
    } finally {
      timeout.abort();
    }
    // go run can exit before its application child: clean the entire owned group.
    try { process.kill(-child.pid, "SIGKILL"); } catch (error) {
      if (error.code !== "ESRCH") throw error;
    }
  }
  await child.completion.catch(() => {});
  children.delete(child);
}
async function cleanup() {
  await Promise.all([...children].map(stop));
}
let interrupted = false;
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.once(signal, async () => {
    interrupted = true;
    await cleanup();
    process.exit(signal === "SIGINT" ? 130 : 143);
  });
}
async function run(command, args, options) {
  const child = start(command, args, options);
  try {
    const [code] = await child.completion;
    if (code !== 0) throw new Error(`${command} failed (${code})`);
  } finally {
    await stop(child);
  }
}
try {
  await mkdir(".build/browser", { recursive: true });
  await run("./scripts/build-release.sh", []);
  const source = await readFile("cmd/adriatic-map/main.go", "utf8");
  const version = source.match(/const version = "([^"]+)"/)[1];
  for (const mode of live ? ["production"] : ["development", "production"]) {
    if (interrupted) break;
    let log = "";
    let baseURL;
    const server = start(mode === "development" ? "./scripts/run.sh" : "./dist/adriatic-map-linux-amd64",
      ["-open=false", "-listen", "127.0.0.1:0"], { stdio: ["ignore", "pipe", "pipe"] });
    for (const stream of [server.stdout, server.stderr]) stream.on("data", (data) => { log += data; });
    try {
      for (let attempt = 0; attempt < 1200; attempt++) {
        if (server.spawnError) throw server.spawnError;
        if (server.exitCode !== null || server.signalCode !== null) throw new Error(`Server exited: ${log}`);
        baseURL = log.match(/is available at (http:\/\/127\.0\.0\.1:\d+\/)/)?.[1];
        if (baseURL) break;
        await delay(100);
      }
      if (!baseURL) throw new Error(`Server readiness timed out: ${log}`);
      const health = await fetch(`${baseURL}healthz`, { signal: AbortSignal.timeout(5000) }).then((r) => r.json());
      if (health.status !== "ok" || health.version !== version || health.name !== "adriatic-map") {
        throw new Error(`Unexpected test deployment health: ${JSON.stringify(health)}`);
      }
      console.log(`${mode}: verified ${version} at ${baseURL}`);
      await run(process.execPath, ["node_modules/@playwright/test/cli.js", "test"], {
        env: { ...process.env, ADRIATIC_TEST_URL: baseURL, ADRIATIC_TEST_MODE: mode, ADRIATIC_LIVE: live ? "1" : "0" },
      });
    } finally {
      await stop(server);
      await writeFile(`.build/browser/${mode}-server.log`, log);
      if (baseURL) {
        // Verify shutdown, not just that the launcher exited.
        let closed = false;
        for (let attempt = 0; attempt < 50; attempt++) {
          try { await fetch(`${baseURL}healthz`, { signal: AbortSignal.timeout(200) }); }
          catch (error) {
            if (error.cause?.code === "ECONNREFUSED") { closed = true; break; }
          }
          await delay(100);
        }
        if (!closed) throw new Error(`Test-owned server still responds at ${baseURL}`);
        console.log(`${mode}: test-owned server stopped`);
      }
    }
  }
} finally {
  await cleanup();
}
