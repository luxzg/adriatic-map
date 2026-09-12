const { test, expect } = require("@playwright/test");

// Synthetic public-tile replacements: no provider traffic, accounts, or saved state.
const basemap = '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><path fill="#dceaf0" d="M0 0h256v256H0z"/><path stroke="#bbd0d9" d="M0 128h256M128 0v256"/></svg>';
const seamark = '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><circle cx="128" cy="128" r="5" fill="#9c278f"/></svg>';
test.beforeEach(async ({ page, baseURL }) => {
  page.testErrors = [];
  page.expectedNetworkErrors = new Set();
  page.on("pageerror", (error) => page.testErrors.push(error.message));
  page.on("console", (message) => {
    if (message.type() !== "error") return;
    const url = message.location().url;
    if (page.expectedNetworkErrors.has(url) && message.text().startsWith("Failed to load resource:")) return;
    page.testErrors.push(message.text());
  });
  page.on("worker", () => page.testErrors.push("Unexpected worker in a worker-free application"));
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.origin === new URL(baseURL).origin) return route.continue();
    if (["tile.openstreetmap.org", "t1.openseamap.org"].includes(url.hostname)) {
      return route.fulfill({ contentType: "image/svg+xml", body: url.hostname === "tile.openstreetmap.org" ? basemap : seamark });
    }
    page.testErrors.push(`Unexpected external request: ${url.origin}`);
    return route.abort();
  });
});
test.afterEach(async ({ page }, testInfo) => {
  await page.screenshot({ path: testInfo.outputPath("final.png"), fullPage: true });
  expect(page.testErrors).toEqual([]);
});
async function ready(page) {
  await page.goto("/");
  await expect(page.locator("#overlay-status")).toHaveText("6 NM coastal zone loaded.");
  await expect.poll(() => page.locator(".leaflet-seamarks-pane img.leaflet-tile-loaded").count()).toBeGreaterThan(0);
}
async function pixels(page) {
  return page.locator(".leaflet-coastalZone-pane canvas").evaluate((canvas) => {
    const values = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height).data;
    let painted = 0, red = 0, blue = 0;
    for (let i = 0; i < values.length; i += 4) {
      if (values[i + 3] > 0) {
        painted++;
        if (values[i] > values[i + 2] * 2) red++;
        if (values[i + 2] > values[i] * 2) blue++;
      }
    }
    return { painted, red, blue };
  });
}
async function uncovered(page, selector) {
  await expect(page.locator(selector)).toBeVisible();
  expect(await page.locator(selector).evaluate((element) => {
    const rect = element.getBoundingClientRect();
    const hit = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2);
    return rect.x >= 0 && rect.y >= 0 && rect.right <= innerWidth && rect.bottom <= innerHeight && element.contains(hit);
  })).toBe(true);
}
async function resetPanelScroll(page) {
  await page.locator(".map-panel").evaluate((panel) => { panel.scrollTop = 0; });
}
async function clickMap(page) {
  const point = await page.evaluate(() => {
    const panel = document.querySelector(".map-panel").getBoundingClientRect();
    return innerWidth > 640 ? { x: innerWidth * 0.7, y: innerHeight * 0.5 }
      : { x: innerWidth * 0.5, y: (panel.bottom + innerHeight - 100) / 2 };
  });
  await page.mouse.click(point.x, point.y);
}

test("real embedded assets, painted geometry, controls and responsive layout", async ({ page, request }) => {
  await ready(page);
  await expect(page.locator("#inspect-toggle")).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator("#seamarks-toggle")).toBeChecked();
  await resetPanelScroll(page);
  await uncovered(page, ".leaflet-control-zoom-in");
  await uncovered(page, '.leaflet-control-attribution a[href="https://www.openstreetmap.org/copyright"]');
  await uncovered(page, '.leaflet-control-attribution a[href="https://www.openseamap.org/"]');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await expect.poll(async () => (await pixels(page)).blue).toBeGreaterThan(100);
  for (const band of ["1", "3", "12", "20", "6"]) {
    await page.selectOption("#distance-select", band);
    await expect(page.locator("#overlay-status")).toHaveText(`${band} NM coastal zone loaded.`);
    await expect(page.locator(".distance-badge")).toHaveText(`${band} NM`);
  }
  await page.fill("#overlay-color-hex", "#ff0000");
  await expect(page.locator("#overlay-color")).toHaveValue("#ff0000");
  await expect.poll(async () => (await pixels(page)).red).toBeGreaterThan(100);
  await page.locator("#overlay-color").evaluate((input) => {
    input.value = "#0e0af5"; input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await expect(page.locator("#overlay-color-hex")).toHaveValue("#0e0af5");
  await page.locator("#opacity-slider").fill("70");
  await expect(page.locator("#opacity-value")).toHaveText("70%");
  await page.uncheck("#overlay-toggle");
  await expect.poll(async () => (await pixels(page)).painted).toBe(0);
  await page.check("#overlay-toggle");
  await expect.poll(async () => (await pixels(page)).blue).toBeGreaterThan(100);
  const tile = await page.locator(".leaflet-tile-pane img").first().getAttribute("src");
  await page.locator(".leaflet-control-zoom-in").click();
  await expect.poll(() => page.locator(".leaflet-tile-pane img").first().getAttribute("src")).not.toBe(tile);
  await expect(page.locator("#map")).not.toHaveClass(/leaflet-zoom-anim/);
  const transform = await page.locator(".leaflet-map-pane").getAttribute("style");
  const viewport = page.viewportSize();
  await page.mouse.move(viewport.width * 0.7, viewport.height * 0.75);
  await page.mouse.down();
  await page.mouse.move(viewport.width * 0.7 - 70, viewport.height * 0.75 - 30, { steps: 8 });
  await page.mouse.up();
  await expect.poll(() => page.locator(".leaflet-map-pane").getAttribute("style")).not.toBe(transform);
  await page.click("#view-adriatic");
  await page.click("#view-dalmatia");
  await expect(page.locator("#map")).not.toHaveClass(/leaflet-zoom-anim/);
  await clickMap(page);
  await expect(page.locator("#inspect-result")).toHaveText("Inspection is off.");
  await page.click("#inspect-toggle");
  await clickMap(page);
  await expect(page.locator("#inspect-result")).toContainText("the selected 6 NM zone.");
  await page.selectOption("#distance-select", "3");
  await expect(page.locator("#inspect-result")).toContainText("Inspection enabled.");
  expect(await page.locator(".leaflet-marker-pane canvas").evaluate((canvas) => {
    const pixels = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height).data;
    return pixels.every((value, i) => i % 4 !== 3 || value === 0);
  })).toBe(true);
  await page.uncheck("#seamarks-toggle");
  await expect(page.locator(".leaflet-seamarks-pane img")).toHaveCount(0);
  await ready(page);
  await resetPanelScroll(page);
  // Root deployment is the explicit contract; no misleading subpath fallback.
  expect((await request.get("/adriatic-map/")).status()).toBe(404);
  for (const path of ["/app.js", "/style.css", "/map-tools.js", "/vendor/leaflet/leaflet.js", "/data/NOTICE.md"]) {
    expect((await request.get(path)).ok()).toBe(true);
  }
});

test("failed band fetch keeps its identity and retries", async ({ page }) => {
  await ready(page);
  let fail = true;
  await page.route("**/data/adriatic_20nm.geojson", (route) => {
    if (!fail) return route.continue();
    page.expectedNetworkErrors.add(route.request().url());
    return route.fulfill({ status: 503, body: "Synthetic unavailable fixture" });
  });
  await page.selectOption("#distance-select", "20");
  await expect(page.locator("#overlay-status")).toContainText("Could not load");
  await expect(page.locator("#distance-select")).toHaveValue("6");
  await expect(page.locator(".distance-badge")).toHaveText("6 NM");
  expect((await pixels(page)).blue).toBeGreaterThan(100);
  fail = false;
  await page.selectOption("#distance-select", "20");
  await expect(page.locator("#overlay-status")).toHaveText("20 NM coastal zone loaded.");
});

test("synthetic seamark outage leaves local tools usable and recovers", async ({ page }) => {
  await page.route("https://t1.openseamap.org/**", (route) => {
    page.expectedNetworkErrors.add(route.request().url());
    return route.abort("failed");
  });
  await page.goto("/");
  await expect(page.locator("#seamarks-status")).toContainText("could not load");
  await page.selectOption("#distance-select", "12");
  await expect(page.locator("#overlay-status")).toHaveText("12 NM coastal zone loaded.");
  await page.uncheck("#seamarks-toggle");
  await expect(page.locator("#seamarks-status")).toBeHidden();
  await page.unroute("https://t1.openseamap.org/**");
  await page.check("#seamarks-toggle");
  await expect.poll(() => page.locator(".leaflet-seamarks-pane img.leaflet-tile-loaded").count()).toBeGreaterThan(0);
  await expect(page.locator("#seamarks-status")).toBeHidden();
});
