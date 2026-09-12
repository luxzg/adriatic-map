const { defineConfig, devices } = require("@playwright/test");
if (!process.env.ADRIATIC_TEST_URL) throw new Error("Use ./scripts/test-browser.sh to own and clean up servers.");
module.exports = defineConfig({
  testDir: "./tests/browser",
  testMatch: process.env.ADRIATIC_LIVE === "1" ? "live.spec.cjs" : "app.spec.cjs",
  outputDir: `.build/browser/${process.env.ADRIATIC_TEST_MODE}${process.env.ADRIATIC_LIVE === "1" ? "-live" : ""}/results`,
  reporter: [["list"]],
  workers: 1,
  retries: 0,
  timeout: 30000,
  use: {
    baseURL: process.env.ADRIATIC_TEST_URL,
    trace: "off",
    screenshot: "only-on-failure",
    serviceWorkers: "block",
  },
  projects: [
    { name: "desktop", use: { viewport: { width: 1280, height: 900 } } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
    { name: "small-mobile", use: { viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true } },
  ],
});
