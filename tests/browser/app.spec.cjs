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

async function tabTo(page, selector) {
  const target = page.locator(selector);
  for (let step = 0; step < 30; step++) {
    await page.keyboard.press("Tab");
    if (await target.evaluate((element) => element === document.activeElement)) {
      await uncovered(page, selector);
      expect(await target.evaluate((element) => element.matches(":focus-visible"))).toBe(true);
      return target;
    }
  }
  throw new Error(`Keyboard traversal did not reach ${selector}`);
}

async function showPanelItem(page, selector) {
  await page.locator(selector).scrollIntoViewIfNeeded();
  await uncovered(page, selector);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
}

// Gate only this page's local overlay response, without arbitrary timing sleeps.
async function holdBand(page, band) {
  const url = `**/data/adriatic_${band}nm.geojson`;
  let release, received;
  const gate = new Promise((resolve) => { release = resolve; });
  const requested = new Promise((resolve) => { received = resolve; });
  await page.route(url, async (route) => {
    received();
    const fail = await gate;
    if (fail) {
      page.expectedNetworkErrors.add(route.request().url());
      await route.fulfill({ status: 503, body: "Synthetic unavailable fixture" });
    } else {
      await route.continue();
    }
  });
  return { requested, release };
}

async function observeBandCompletion(page, band) {
  // Observe the public fetch/JSON boundary, not private application state. Waiting
  // until the following frame also drains the application's promise continuations.
  await page.addInitScript((distance) => {
    const fetch = window.fetch;
    window.testBandCompletions = 0;
    window.fetch = async (...args) => {
      const response = await fetch(...args);
      if (String(args[0]).endsWith(`/adriatic_${distance}nm.geojson`)) {
        if (!response.ok) requestAnimationFrame(() => { window.testBandCompletions++; });
        else {
          const json = response.json.bind(response);
          response.json = async () => {
            const document = await json();
            requestAnimationFrame(() => { window.testBandCompletions++; });
            return document;
          };
        }
      }
      return response;
    };
  }, band);
}

async function noInspectionMarker(page) {
  expect(await page.locator(".leaflet-marker-pane canvas").evaluateAll((canvases) =>
    canvases.every((canvas) => {
      const values = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height).data;
      return values.every((value, index) => index % 4 !== 3 || value === 0);
    }),
  )).toBe(true);
}

test("real embedded assets, painted geometry, controls and responsive layout", async ({ page, request }) => {
  await ready(page);
  await expect(page.locator("#inspect-toggle")).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator("#seamarks-toggle")).toBeChecked();
  await resetPanelScroll(page);
  await uncovered(page, ".leaflet-control-zoom-in");
  await uncovered(page, ".leaflet-control-zoom-out");
  const zoom = await page.locator(".leaflet-control-zoom").boundingBox();
  const notice = await page.locator(".navigation-notice").boundingBox();
  expect(zoom.y + zoom.height <= notice.y || zoom.x + zoom.width <= notice.x).toBe(true);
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
  const loadedTiles = page.locator(".leaflet-tile-pane img.leaflet-tile-loaded");
  await expect(loadedTiles.first()).toBeVisible();
  const tile = await loadedTiles.first().getAttribute("src");
  const tileZoom = Number(new URL(tile).pathname.split("/")[1]);
  await page.locator(".leaflet-control-zoom-in").click();
  // Leaflet can retain lower-zoom tiles while loading the next level.
  await expect(page.locator(
    `.leaflet-tile-pane img.leaflet-tile-loaded[src^="https://tile.openstreetmap.org/${tileZoom + 1}/"]`,
  ).first()).toBeVisible();
  await expect(page.locator(".leaflet-map-pane")).not.toHaveClass(/\bleaflet-zoom-anim\b/);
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

test("failed band fetch keeps its identity and retries", async ({ page }, testInfo) => {
  await ready(page);
  const held = await holdBand(page, 20);
  await page.click("#inspect-toggle");
  await page.selectOption("#distance-select", "20");
  await held.requested;
  await expect(page.locator("#overlay-status")).toHaveText("Loading 20 NM coastal zone…");
  await expect(page.locator("#overlay-toggle")).toBeDisabled();
  await expect(page.locator("#distance-select")).toBeEnabled();
  await expect(page.locator("#overlay-color-hex")).toBeEnabled();
  await expect(page.locator(".distance-badge")).toHaveText("6 NM");
  await clickMap(page);
  await expect(page.locator("#inspect-result")).toContainText("Inspection enabled.");
  await noInspectionMarker(page);
  await showPanelItem(page, "#overlay-status");
  await page.screenshot({ path: testInfo.outputPath("loading.png") });
  await showPanelItem(page, "#seamarks-toggle");
  await page.locator("#seamarks-toggle").press("Space");
  await expect(page.locator("#seamarks-toggle")).not.toBeChecked();
  held.release(true);
  await expect(page.locator("#overlay-status")).toContainText("Could not load");
  await expect(page.locator("#distance-select")).toHaveValue("6");
  await expect(page.locator(".distance-badge")).toHaveText("6 NM");
  await expect(page.locator("#overlay-toggle")).toBeEnabled();
  await showPanelItem(page, "#overlay-status");
  await page.screenshot({ path: testInfo.outputPath("load-error.png") });
  await showPanelItem(page, "#inspect-toggle");
  await page.locator("#inspect-toggle").press("Enter");
  await expect(page.locator("#inspect-toggle")).toHaveAttribute("aria-pressed", "false");
  expect((await pixels(page)).blue).toBeGreaterThan(100);
  await page.unroute("**/data/adriatic_20nm.geojson");
  await showPanelItem(page, "#distance-select");
  await page.selectOption("#distance-select", "20");
  await expect(page.locator("#overlay-status")).toHaveText("20 NM coastal zone loaded.");
});

test("keyboard traversal and activation keep panel controls and focus accessible", async ({ page }, testInfo) => {
  await ready(page);
  await tabTo(page, "#distance-select");
  await page.keyboard.press("Home");
  await page.keyboard.press("Enter");
  await expect(page.locator("#distance-select")).toHaveValue("1");
  await expect(page.locator("#overlay-status")).toHaveText("1 NM coastal zone loaded.");
  await tabTo(page, "#overlay-color");
  await tabTo(page, "#overlay-color-hex");
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.insertText("#zzzzzz");
  await expect(page.locator("#overlay-color-hex")).toHaveAttribute("aria-invalid", "true");
  await showPanelItem(page, "#color-error");
  await page.screenshot({ path: testInfo.outputPath("invalid-color.png") });
  await expect(page.locator("#overlay-color-hex")).toBeFocused();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.insertText("#ff0000");
  await expect(page.locator("#color-error")).toBeHidden();
  await expect.poll(async () => (await pixels(page)).red).toBeGreaterThan(100);
  await tabTo(page, "#overlay-toggle");
  await page.keyboard.press("Space");
  await expect.poll(async () => (await pixels(page)).painted).toBe(0);
  await page.keyboard.press("Space");
  await tabTo(page, "#opacity-slider");
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("#opacity-value")).toHaveText("50%");
  await tabTo(page, "#seamarks-toggle");
  await page.keyboard.press("Space");
  await expect(page.locator(".leaflet-seamarks-pane img")).toHaveCount(0);
  await page.keyboard.press("Space");
  await expect.poll(() => page.locator(".leaflet-seamarks-pane img.leaflet-tile-loaded").count()).toBeGreaterThan(0);
  await tabTo(page, "#view-adriatic");
  await page.keyboard.press("Enter");
  await expect(page.locator("#map")).not.toHaveClass(/leaflet-zoom-anim/);
  await tabTo(page, "#view-dalmatia");
  await page.keyboard.press("Enter");
  await tabTo(page, "#inspect-toggle");
  await page.keyboard.press("Enter");
  await expect(page.locator("#inspect-toggle")).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Space");
  await expect(page.locator("#inspect-result")).toHaveText("Inspection is off.");
  await tabTo(page, ".map-info summary");
  await page.keyboard.press("Enter");
  await expect(page.locator(".map-info")).toHaveAttribute("open", "");
  await tabTo(page, '.map-info a[href="/data/NOTICE.md"]');
  await tabTo(page, '.map-info a[href*="github.com"]');
  await page.keyboard.press("Shift+Tab");
  await expect(page.locator('.map-info a[href="/data/NOTICE.md"]')).toBeFocused();
});

for (const fail of [false, true]) {
  test(`rapid changes ignore a stale ${fail ? "failed" : "successful"} band response`, async ({ page }) => {
    await observeBandCompletion(page, 12);
    await ready(page);
    const held = await holdBand(page, 12);
    await page.selectOption("#distance-select", "12");
    await held.requested;
    await page.selectOption("#distance-select", "3");
    await page.selectOption("#distance-select", "20");
    await expect(page.locator("#overlay-status")).toHaveText("20 NM coastal zone loaded.");
    await expect.poll(async () => (await pixels(page)).blue).toBeGreaterThan(100);
    const rendered = await pixels(page);
    const summary = await page.locator("#data-summary").textContent();
    held.release(fail);
    await expect.poll(() => page.evaluate(() => window.testBandCompletions)).toBe(1);
    await expect(page.locator("#distance-select")).toHaveValue("20");
    await expect(page.locator(".distance-badge")).toHaveText("20 NM");
    await expect(page.locator("#overlay-status")).toHaveText("20 NM coastal zone loaded.");
    await expect(page.locator("#data-summary")).toHaveText(summary);
    expect(await pixels(page)).toEqual(rendered);
  });
}

for (const action of ["switch band", "disable inspection"]) {
  test(`pending inspection stays cleared after ${action}`, async ({ page }) => {
    await observeBandCompletion(page, 20);
    await ready(page);
    const held = await holdBand(page, 20);
    await page.click("#inspect-toggle");
    await clickMap(page);
    await held.requested;
    await expect(page.locator("#inspect-result")).toHaveText("Loading distance bands…");
    if (action === "switch band") {
      await page.selectOption("#distance-select", "1");
      await expect(page.locator("#overlay-status")).toHaveText("1 NM coastal zone loaded.");
    } else {
      await page.click("#inspect-toggle");
    }
    const cleared = await page.locator("#inspect-result").textContent();
    held.release(false);
    await expect.poll(() => page.evaluate(() => window.testBandCompletions)).toBe(1);
    await expect(page.locator("#inspect-result")).toHaveText(cleared);
    await noInspectionMarker(page);
    if (action === "disable inspection") await page.click("#inspect-toggle");
    await clickMap(page);
    await expect(page.locator("#inspect-result")).toContainText(`the selected ${action === "switch band" ? "1" : "6"} NM zone.`);
  });
}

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
