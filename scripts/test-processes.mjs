// GPL-3.0-or-later. Internal test ownership utilities, not a command wrapper.
import { spawn } from "node:child_process";
import { mkdir, mkdtemp, realpath, rm } from "node:fs/promises";
import { join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

export async function assertClosed(baseURL) {
  for (let attempt = 0; attempt < 50; attempt++) {
    try { await fetch(`${baseURL}healthz`, { signal: AbortSignal.timeout(200) }); }
    catch (error) {
      if (error.cause?.code === "ECONNREFUSED") return;
    }
    await delay(100);
  }
  throw new Error(`Test-owned server still responds at ${baseURL}`);
}

export class TestProcesses {
  children = new Set();
  directories = new Set();
  closing = false;
  stopping = new Map();
  allocating = new Set();

  constructor() {
    if (process.platform !== "linux") throw new Error("Test process groups require Linux; Windows remains manual.");
    this.signals = new Map(["SIGINT", "SIGTERM"].map((signal) => [signal, () => {
      this.cleanup().then(() => process.exit(signal === "SIGINT" ? 130 : 143), (error) => {
        console.error(error);
        process.exit(1);
      });
    }]));
    for (const [signal, handler] of this.signals) process.on(signal, handler);
  }

  buildDirectory() {
    if (this.closing) throw new Error("Test run is stopping");
    const operation = this.allocateDirectory();
    this.allocating.add(operation);
    operation.finally(() => this.allocating.delete(operation)).catch(() => {});
    return operation;
  }

  async allocateDirectory() {
    const root = resolve(".build");
    await mkdir(root, { recursive: true });
    if (await realpath(root) !== root) throw new Error("Refusing symlinked .build directory");
    if (this.closing) throw new Error("Test run is stopping");
    const directory = await mkdtemp(join(root, "test-build."));
    this.directories.add(directory);
    if (this.closing) throw new Error("Test run is stopping");
    return directory;
  }

  start(command, args, options = {}) {
    if (this.closing) throw new Error("Test run is stopping");
    const child = spawn(command, args, { stdio: "inherit", ...options, detached: true });
    this.children.add(child);
    child.completion = new Promise((resolveCompletion, reject) => {
      child.once("error", (error) => { child.spawnError = error; reject(error); });
      child.once("exit", (code, signal) => resolveCompletion([code, signal]));
    });
    child.completion.catch(() => {});
    return child;
  }

  stop(child) {
    if (this.stopping.has(child)) return this.stopping.get(child);
    const operation = this.stopOwned(child);
    this.stopping.set(child, operation);
    return operation;
  }

  async stopOwned(child) {
    if (!this.children.has(child)) return;
    const signalGroup = (signal) => {
      if (!child.pid) return;
      try { process.kill(-child.pid, signal); }
      catch (error) { if (error.code !== "ESRCH") throw error; }
    };
    signalGroup("SIGTERM");
    const timeout = new AbortController();
    try {
      await Promise.race([child.completion.catch(() => {}), delay(3000, undefined, { signal: timeout.signal })]);
    } finally { timeout.abort(); }
    // A launcher may exit while its app child still owns the listener.
    signalGroup("SIGKILL");
    await child.completion.catch(() => {});
    if (child.baseURL) await assertClosed(child.baseURL);
    this.children.delete(child);
  }

  async run(command, args, options) {
    const child = this.start(command, args, options);
    try {
      const [code, signal] = await child.completion;
      if (code !== 0) throw new Error(`${command} failed (${signal || code})`);
    } finally { await this.stop(child); }
  }

  async server(command, args, { timeoutMs = 120000 } = {}) {
    const child = this.start(command, args, { stdio: ["ignore", "pipe", "pipe"] });
    child.log = "";
    for (const stream of [child.stdout, child.stderr]) stream.on("data", (data) => {
      child.log = (child.log + data).slice(-65536);
      child.baseURL ||= child.log.match(/is available at (http:\/\/127\.0\.0\.1:\d+\/)/)?.[1];
    });
    try {
      const deadline = Date.now() + timeoutMs;
      while (Date.now() < deadline) {
        if (child.spawnError) throw child.spawnError;
        if (child.exitCode !== null || child.signalCode !== null) throw new Error(`Server exited: ${child.log}`);
        if (child.baseURL) return child;
        await delay(50);
      }
      throw new Error(`Server readiness timed out: ${child.log}`);
    } catch (error) {
      await this.stop(child);
      throw error;
    }
  }

  async cleanup() {
    if (this.cleanupPromise) return this.cleanupPromise;
    this.closing = true;
    this.cleanupPromise = (async () => {
      await Promise.allSettled([...this.allocating]);
      const results = await Promise.allSettled([...this.children].map((child) => this.stop(child)));
      const failure = results.find((result) => result.status === "rejected");
      if (failure) throw failure.reason;
      for (const directory of this.directories) await rm(directory, { recursive: true });
      this.directories.clear();
      for (const [signal, handler] of this.signals) process.removeListener(signal, handler);
    })();
    return this.cleanupPromise;
  }
}
