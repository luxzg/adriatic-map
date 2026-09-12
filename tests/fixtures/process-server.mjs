// Synthetic disposable HTTP process, including a launcher that exits first.
import { createServer } from "node:http";
import { spawn } from "node:child_process";
const mode = process.argv[2];
if (mode === "exit") process.exit(7);
if (mode === "silent") {
  setInterval(() => {}, 1000);
} else if (mode === "launcher") {
  const child = spawn(process.execPath, [process.argv[1], "healthy"], { stdio: ["ignore", "inherit", "inherit", "ipc"] });
  child.once("message", () => process.exit(0));
} else {
  // Ignore graceful termination so tests prove group-wide force cleanup too.
  process.on("SIGTERM", () => {});
  const server = createServer((_request, response) => response.end('{"status":"ok"}'));
  server.listen(0, "127.0.0.1", () => {
    console.log(`fixture is available at http://127.0.0.1:${server.address().port}/`);
    process.send?.("ready");
  });
}
