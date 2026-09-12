const { test, expect } = require("@playwright/test");

test("opt-in public providers deliver viewport tiles", async ({ page }, testInfo) => {
  const exceptions = [];
  page.on("pageerror", (error) => exceptions.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") exceptions.push(message.text());
  });
  await page.goto("/");
  await expect(page.locator("#overlay-status")).toHaveText("6 NM coastal zone loaded.");
  await expect.poll(() => page.locator(".leaflet-tile-pane img.leaflet-tile-loaded").count()).toBeGreaterThan(0);
  await expect.poll(() => page.locator(".leaflet-seamarks-pane img.leaflet-tile-loaded").count()).toBeGreaterThan(0);
  await expect(page.locator("#seamarks-status")).toBeHidden();
  await page.screenshot({ path: testInfo.outputPath("live-viewport.png") });
  expect(exceptions).toEqual([]);
});
