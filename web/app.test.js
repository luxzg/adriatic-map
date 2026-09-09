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
  const map = {
    handlers: {},
    fitBounds() {}, createPane() {}, getPane: () => ({ style: {} }),
    getContainer: () => ({ classList: { toggle() {} } }),
    on(event, handler) { this.handlers[event] = handler; },
    hasLayer: (layer) => layers.has(layer),
    removeLayer: (layer) => layers.delete(layer),
  };
  function layer(properties) {
    return {
      ...properties,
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
      tileLayer: () => ({ addTo() {} }),
      control: { scale: () => ({ addTo() {} }) },
      geoJSON: (data) => layer({ kind: "overlay", distance: data.distance }),
      circleMarker: () => layer({ kind: "marker" }),
    },
    AdriaticMapTools: mapTools,
    fetch: async (url) => {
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
    element, failures, requests,
    visibleDistances: () => [...layers].filter((item) => item.kind === "overlay").map((item) => item.distance),
    markerCount: () => [...layers].filter((item) => item.kind === "marker").length,
    async select(nm) {
      element("#distance-select").value = String(nm);
      element("#distance-select").handlers.change();
      await flush();
    },
    toggleInspect() { element("#inspect-toggle").handlers.click(); },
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
