// Isolated signal target for the shared browser/smoke process lifecycle tests.
import { TestProcesses } from "../../scripts/test-processes.mjs";
import { fileURLToPath } from "node:url";
const owned = new TestProcesses();
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => process.send?.({ signal }));
try {
  const directory = await owned.buildDirectory();
  const server = await owned.server(process.execPath, [fileURLToPath(new URL("process-server.mjs", import.meta.url)), "healthy"]);
  process.send({ directory, baseURL: server.baseURL });
  await new Promise(() => {});
} finally {
  await owned.cleanup();
}
