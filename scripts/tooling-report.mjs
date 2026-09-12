// Read-only upstream metadata checks; never install or upgrade tools implicitly.
import { readFile } from "node:fs/promises";
const releases = JSON.parse(await readFile(".build/tooling/go-releases.json", "utf8"));
const stable = releases.filter((release) => release.stable).map((release) => release.version);
if (stable.length < 2) throw new Error("Expected the two supported stable Go series from go.dev");
console.log(`Official supported Go patches: ${stable.join(", ")} (https://go.dev/dl/)`);
async function metadata(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(30000) });
  if (!response.ok) throw new Error(`Metadata check failed: ${response.status} ${url}`);
  return response.json();
}
const nodeReleases = await metadata("https://nodejs.org/dist/index.json");
const installedMajor = process.versions.node.split(".")[0];
const sameSeries = nodeReleases.find((release) => release.version.startsWith(`v${installedMajor}.`));
if (!sameSeries) throw new Error("Installed Node series not found upstream");
console.log(`Latest Node ${installedMajor} patch: ${sameSeries.version}; newest LTS: ${nodeReleases.find((r) => r.lts).version}`);
for (const name of ["@playwright/test", "leaflet", "npm"]) {
  const entry = await metadata(`https://registry.npmjs.org/${encodeURIComponent(name)}/latest`);
  console.log(`npm registry latest ${name}: ${entry.version}`);
}
console.log("Review support policy and migration notes before upgrading. An unavailable metadata service is not an up-to-date result.");
