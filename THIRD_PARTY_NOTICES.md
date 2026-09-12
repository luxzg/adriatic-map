# Third-party notices

## Leaflet

The browser application includes Leaflet 1.9.4, downloaded from the official npm
release archive and vendored under `web/vendor/leaflet/`.

- Project: <https://leafletjs.com/>
- Source: <https://github.com/Leaflet/Leaflet>
- Release archive SHA-1: `23fae724e282fa25745aff82ca4d394748db7d8d`
- License: BSD 2-Clause; the verbatim license is at
  `web/vendor/leaflet/LICENSE`

The 2026-09-12 integrity test uses the upstream download page's SHA-256 values
for JS/CSS. CSS comparison normalizes LF to the upstream CRLF line endings.

## Development-only Playwright

Playwright 1.63.0 and its dependencies are pinned by `package-lock.json` for browser
validation. Playwright is Apache-2.0 licensed; installed notices are under
`node_modules/`. Its separately installed Chromium build carries its own bundled
third-party notices. Neither Playwright nor Chromium is shipped in the Go binary.
See [Playwright source/license](https://github.com/microsoft/playwright) and
`docs/MAINTENANCE.md` for downloads, reproducibility, and artifact policy.

## OpenStreetMap

OpenStreetMap basemap and geographic data attribution and licensing are documented
in `README.md`, `docs/DATA.md`, and `data/generated/NOTICE.md`. OpenStreetMap data is
not relicensed under the application's GPL license.

## OpenSeaMap

The application requests online seamark tiles directly from
`https://t1.openseamap.org/seamark/{z}/{x}/{y}.png`. It does not bundle, proxy, or
bulk-download these tiles and includes no OpenSeaMap application source code.

- Project: <https://www.openseamap.org/>
- Tile license stated in the [project FAQ](https://openseamap.org/index.php?L=1&id=faq):
  [Creative Commons Attribution-ShareAlike 2.0](https://creativecommons.org/licenses/by-sa/2.0/).
- Underlying OSM/OpenSeaMap database content remains under ODbL.
- Visible map credit: OpenStreetMap contributors plus Seamarks © OpenSeaMap and
  the tile-license link. These third-party terms are separate from the application GPL.
- The layer is informational and cannot replace official nautical charts; see
  [OpenSeaMap's warning](https://www.openseamap.org/index.php?L=1&id=imprint).
