# Third-party notices

## Leaflet

The browser application includes Leaflet 1.9.4, downloaded from the official npm
release archive and vendored under `web/vendor/leaflet/`.

- Project: <https://leafletjs.com/>
- Source: <https://github.com/Leaflet/Leaflet>
- Release archive SHA-1: `23fae724e282fa25745aff82ca4d394748db7d8d`
- License: BSD 2-Clause; the verbatim license is at
  `web/vendor/leaflet/LICENSE`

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
