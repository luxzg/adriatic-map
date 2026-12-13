"use strict";

// Exercise actual application handlers without a browser or third-party test framework.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { test } = require("node:test");
const mapTools = require("./map-tools.js");

const flush = () => new Promise((resolve) => setImmediate(resolve));

async function application(failedDistances = []) {
  const elements = new Map();
  function element(selector) {
    if (!elements.has(selector)) {
      elements.set(selector, {
        value: "", textContent: "", checked: true, disabled: false,
        handlers: {}, attributes: {},
        addEventListener(event, handler) { this.handlers[event] = handler; },
        setAttribute(name, value) { this.attributes[name] = value; },
        replaceChildren() {}, append() {},
      });
    }
    return elements.get(selector);
  }
  const layers = new Set();
  const panes = new Map();
  const tileLayers = [];
  const map = {
    zoomControl: { setPosition() {} },
    handlers: {},
    fitBounds() {},
    createPane(name) { panes.set(name, { style: {} }); },
    getPane: (name) => panes.get(name),
    getContainer: () => ({ classList: { toggle() {} } }),
    on(event, handler) { this.handlers[event] = handler; },
    hasLayer: (layer) => layers.has(layer),
    removeLayer: (layer) => layers.delete(layer),
  };
  function layer(properties) {
    return {
      ...properties,
      handlers: {},
      on(event, handler) { this.handlers[event] = handler; return this; },
      addTo() { layers.add(this); return this; },
      setStyle() {},
    };
  }
  const configurations = [1, 3, 6, 12, 20].map((nm) => ({
    nautical_miles: nm, metres: nm * 1852,
    geojson: `/data/${nm}.geojson`, metadata: `/data/${nm}.json`,
  }));
  const failures = new Set(failedDistances);
  const holds = new Map();
  const requests = [];
  const context = {
    document: {
      querySelector: element, createElement: () => element("option"),
      documentElement: { style: { setProperty() {} } },
    },
    L: {
      map: () => map,
      latLngBounds: () => ({ pad() { return this; } }),
      tileLayer: (url, options) => {
        const item = layer({ kind: "tile", url, options });
        tileLayers.push(item);
        return item;
      },
      control: { scale: () => ({ addTo() {} }) },
      geoJSON: (data) => layer({ kind: "overlay", distance: data.distance }),
      circleMarker: (_, options) => layer({ kind: "marker", options }),
    },
    AdriaticMapTools: mapTools,
    fetch: async (url, options) => {
      assert.equal(options?.cache, "no-cache");
      requests.push(url);
      if (url === "/data/overlays.json") {
        return { ok: true, json: async () => ({ default_nautical_miles: 6, overlays: configurations }) };
      }
      const nm = Number(url.match(/\/(\d+)\./)[1]);
      if (url.endsWith(".geojson")) {
        if (holds.has(nm)) await holds.get(nm).promise;
        if (failures.has(nm)) return { ok: false, status: 503 };
        return { ok: true, json: async () => ({
          type: "FeatureCollection", distance: nm,
          features: [{ type: "Feature", geometry: {
            type: "Polygon", coordinates: [[[0, 0], [nm, 0], [nm, nm], [0, nm], [0, 0]]],
          } }],
        }) };
      }
      return { ok: true, json: async () => ({
        buffer_nautical_miles: nm, buffer_metres: nm * 1852,
        source_name: "test coast", source_date: "test snapshot",
      }) };
    },
  };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, "app.js"), "utf8"), context);
  await flush();
  return {
    element, failures, requests, panes,
    seamarkLayer: tileLayers.find((item) => item.url.includes("openseamap.org")),
    visibleTiles: () => [...layers].filter((item) => item.kind === "tile"),
    markerPane: () => [...layers].find((item) => item.kind === "marker")?.options.pane,
    visibleDistances: () => [...layers].filter((item) => item.kind === "overlay").map((item) => item.distance),
    markerCount: () => [...layers].filter((item) => item.kind === "marker").length,
    async select(nm) {
      element("#distance-select").value = String(nm);
      element("#distance-select").handlers.change();
      await flush();
    },
    toggleInspect() { element("#inspect-toggle").handlers.click(); },
    toggleSeamarks(enabled) {
      element("#seamarks-toggle").checked = enabled;
      element("#seamarks-toggle").handlers.change();
    },
    async inspect() { map.handlers.click({ latlng: { lat: 2, lng: 2 } }); await flush(); },
    hold(nm) {
      let release;
      const promise = new Promise((resolve) => { release = resolve; });
      holds.set(nm, { promise });
      return async () => { release(); await flush(); };
    },
  };
}

test("inspection defaults off and does not request other bands on ordinary clicks", async () => {
  const app = await application();
  const count = app.requests.length;
  await app.inspect();
  assert.equal(app.requests.length, count);
  assert.equal(app.markerCount(), 0);
  assert.equal(app.element("#inspect-toggle").attributes["aria-pressed"], "false");
});

test("switching distance clears the previous inspection and marker", async () => {
  const app = await application();
  app.toggleInspect();
  await app.inspect();
  assert.match(app.element("#inspect-result").textContent, /Inside the selected 6 NM/);
  assert.equal(app.markerCount(), 1);
  await app.select(1);
  assert.equal(app.markerCount(), 0);
  assert.match(app.element("#inspect-result").textContent, /Select a map point/);
  await app.inspect();
  assert.match(app.element("#inspect-result").textContent, /Outside the selected 1 NM/);
});

test("failed switch retains the previous layer, label, selector and metadata; retry works", async () => {
  const app = await application([20]);
  const summary = app.element("#data-summary").textContent;
  await app.select(20);
  assert.deepEqual(app.visibleDistances(), [6]);
  assert.equal(app.element(".distance-badge").textContent, "6 NM");
  assert.equal(app.element("#distance-select").value, "6");
  assert.equal(app.element("#data-summary").textContent, summary);
  assert.match(app.element("#overlay-status").textContent, /HTTP 503/);
  app.failures.clear();
  await app.select(20);
  assert.deepEqual(app.visibleDistances(), [20]);
  assert.equal(app.element(".distance-badge").textContent, "20 NM");
});

test("initial loading failure leaves no claimed zone and can recover", async () => {
  const app = await application([6]);
  assert.deepEqual(app.visibleDistances(), []);
  assert.equal(app.element(".distance-badge").textContent, "Unavailable");
  assert.equal(app.element("#overlay-toggle").disabled, true);
  await app.select(3);
  assert.deepEqual(app.visibleDistances(), [3]);
  assert.equal(app.element("#overlay-toggle").disabled, false);
});

test("out-of-order distance responses cannot overwrite the latest selection", async () => {
  const app = await application();
  const release = app.hold(12);
  await app.select(12);
  assert.equal(app.element(".distance-badge").textContent, "6 NM");
  await app.select(20);
  await release();
  assert.deepEqual(app.visibleDistances(), [20]);
  assert.equal(app.element("#distance-select").value, "20");
  assert.equal(app.element(".distance-badge").textContent, "20 NM");
});

test("a late failed distance response cannot replace the latest successful state", async () => {
  const app = await application([12]);
  const release = app.hold(12);
  await app.select(12);
  await app.select(20);
  const summary = app.element("#data-summary").textContent;
  await release();
  assert.deepEqual(app.visibleDistances(), [20]);
  assert.equal(app.element("#distance-select").value, "20");
  assert.equal(app.element(".distance-badge").textContent, "20 NM");
  assert.equal(app.element("#overlay-status").textContent, "20 NM coastal zone loaded.");
  assert.equal(app.element("#data-summary").textContent, summary);
  assert.equal(app.element("#overlay-toggle").disabled, false);
});

test("switching bands invalidates an inspection still awaiting data", async () => {
  const app = await application();
  const release = app.hold(20);
  app.toggleInspect();
  await app.inspect();
  assert.equal(app.element("#inspect-result").textContent, "Loading distance bands…");
  await app.select(1);
  await release();
  assert.equal(app.markerCount(), 0);
  assert.match(app.element("#inspect-result").textContent, /Select a map point/);
});

test("disabling inspection ignores its in-flight completion and supports reuse", async () => {
  const app = await application();
  const release = app.hold(20);
  app.toggleInspect();
  await app.inspect();
  assert.equal(app.element("#inspect-result").textContent, "Loading distance bands…");
  app.toggleInspect();
  await release();
  assert.equal(app.markerCount(), 0);
  assert.equal(app.element("#inspect-result").textContent, "Inspection is off.");
  app.toggleInspect();
  await app.inspect();
  assert.equal(app.markerCount(), 1);
  assert.match(app.element("#inspect-result").textContent, /Inside the selected 6 NM/);
});

test("inspection ignores clicks while a distance switch is pending", async () => {
  const app = await application();
  const release = app.hold(20);
  app.toggleInspect();
  await app.select(20);
  await app.inspect();
  await release();
  assert.equal(app.markerCount(), 0);
  assert.match(app.element("#inspect-result").textContent, /Select a map point/);
});

test("seamarks start enabled with attribution and a non-interactive pane above the zone", async () => {
  const app = await application();
  assert.equal(app.element("#seamarks-toggle").checked, true);
  assert.ok(app.visibleTiles().includes(app.seamarkLayer));
  assert.equal(app.seamarkLayer.url, "https://t1.openseamap.org/seamark/{z}/{x}/{y}.png");
  assert.equal(app.seamarkLayer.options.pane, "seamarks");
  assert.match(app.seamarkLayer.options.attribution, /OpenSeaMap/);
  assert.match(app.seamarkLayer.options.attribution, /creativecommons.org\/licenses\/by-sa\/2.0/);
  assert.equal(app.seamarkLayer.options.keepBuffer, 0);
  assert.equal(app.seamarkLayer.options.updateWhenIdle, true);
  assert.equal(app.seamarkLayer.options.maxNativeZoom, 18);
  assert.ok(app.panes.get("seamarks").style.zIndex > app.panes.get("coastalZone").style.zIndex);
  assert.equal(app.panes.get("seamarks").style.pointerEvents, "none");
  app.toggleInspect();
  await app.inspect();
  assert.equal(app.markerPane(), "markerPane");
});

test("seamark toggle leaves basemap and distance geometry unchanged and resets on load", async () => {
  const app = await application();
  app.toggleSeamarks(false);
  assert.equal(app.visibleTiles().length, 1);
  assert.deepEqual(app.visibleDistances(), [6]);
  app.toggleSeamarks(true);
  assert.equal(app.visibleTiles().length, 2);
  assert.deepEqual(app.visibleDistances(), [6]);
  app.toggleSeamarks(false);
  const reloaded = await application();
  assert.ok(reloaded.visibleTiles().includes(reloaded.seamarkLayer));
});

test("seamark tile failures warn without blocking local distance and inspection tools", async () => {
  const app = await application();
  app.seamarkLayer.handlers.loading();
  app.seamarkLayer.handlers.tileerror();
  app.seamarkLayer.handlers.load();
  assert.equal(app.element("#seamarks-status").hidden, false);
  assert.match(app.element("#seamarks-status").textContent, /could not load/);
  await app.select(1);
  app.toggleInspect();
  await app.inspect();
  assert.deepEqual(app.visibleDistances(), [1]);
  assert.match(app.element("#inspect-result").textContent, /Outside the selected 1 NM/);
  app.seamarkLayer.handlers.loading();
  app.seamarkLayer.handlers.load();
  assert.equal(app.element("#seamarks-status").hidden, true);
});

test("disabling seamarks hides failures and ignores late tile errors", async () => {
  const app = await application();
  app.seamarkLayer.handlers.tileerror();
  app.toggleSeamarks(false);
  app.seamarkLayer.handlers.tileerror();
  app.seamarkLayer.handlers.load();
  assert.equal(app.element("#seamarks-status").hidden, true);
  app.toggleSeamarks(true);
  app.seamarkLayer.handlers.load();
  assert.equal(app.element("#seamarks-status").hidden, true);
});
