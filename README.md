# Adriatic Map

Adriatic Map is a small cross-platform web application for exploring the
parts of the Adriatic Sea that are within a mathematically calculated distance of
the nearest exposed land. It provides precomputed **1, 3, 6, 12, and 20 nautical
mile** choices from mainland coasts, islands, and islets represented in published
geographic data.

> **Informational visualization only. Not an official nautical chart or a substitute
> for official navigational data.**

## Download and run

Choose your executable under **Assets** in the [latest GitHub release](https://github.com/luxzg/adriatic-map/releases/latest).
The UI and all five distance overlays are built in. You only need the executable
and a web browser. The OpenStreetMap background and OpenSeaMap seamarks use the
internet.

| Platform | Download | Run |
| --- | --- | --- |
| Windows x64 | `adriatic-map-windows-amd64.exe` | Double-click the executable |
| Linux x64 (Intel/AMD) | `adriatic-map-linux-amd64` | Run the Linux commands below |
| Linux ARM64 | `adriatic-map-linux-arm64` | Use the Linux commands with the ARM64 filename |

On Linux, open a terminal in the download folder:

```bash
chmod +x adriatic-map-linux-amd64
./adriatic-map-linux-amd64
```

The map opens in your browser. If the browser does not open, use the local URL
printed by the executable. Stop the local server with Ctrl+C or close its
console window on Windows. The release includes `SHA256SUMS` for verifying the
downloads and source archives for the exact tagged version.

Version **0.3.4** is built with Go 1.27.4. Linux x64 has automated runtime
and browser coverage. Linux ARM64 and Windows x64 are cross-built and await
native runtime checks. See [docs/DATA.md](docs/DATA.md) for the coastline
method and [PROJECT_SETUP.md](PROJECT_SETUP.md) for development and release details.

## Included in v1

- Interactive Adriatic map with pan and zoom.
- Precomputed, merged 1/3/6/12/20 NM coastal-distance overlays.
- Online OpenSeaMap seamarks above the distance zones, enabled on every page load.
- Distance selection plus overlay visibility, opacity, color-picker, and hex controls.
- Point inspection that is off by default and reports an approximate precomputed
  distance band only when enabled.
- Quick views for the full Adriatic and Dalmatia.
- Detailed OSM-derived mainland, island, and islet geometry.
- Reproducible offline preprocessing; no large live Overpass request at startup.
- Self-contained Linux and Windows executables without a database.

The application is a tiny Go executable that serves an embedded local Leaflet
frontend and prepared overlays. A separate Python GIS tool regenerates the overlays;
end users do not need Python or GIS packages.

## Data and attribution

The land source is the OSM-derived coastline polygon dataset published at
[osmdata.openstreetmap.de](https://osmdata.openstreetmap.de/data/land-polygons.html).
OpenStreetMap data is © OpenStreetMap contributors and licensed under the
[ODbL 1.0](https://www.openstreetmap.org/copyright). A normal interactive OSM
basemap retains visible attribution. The separate OpenSeaMap seamark tiles carry
OpenSeaMap attribution and a CC BY-SA 2.0 license link, as specified by its
[licensing FAQ](https://openseamap.org/index.php?L=1&id=faq). These symbols do not
change the coastline or the distance calculations.

The application code and original project content are licensed under
[GPL-3.0-or-later](LICENSE). OSM inputs and generated OSM-derived data remain governed
by their applicable ODbL terms. See [docs/DATA.md](docs/DATA.md) and the shipped
[generated-data notice](data/generated/NOTICE.md) for the data workflow, provenance,
validation, and limitations.

## Run from source

Go 1.26 or newer is required:

```bash
./scripts/run.sh
```

The server listens on <http://127.0.0.1:8080/> and opens the default browser. Use
`./scripts/run.sh -open=false` to suppress browser launch or pass any available
loopback port, for example `./scripts/run.sh -listen 127.0.0.1:9000`. Port `0` asks
the operating system to choose a free port and the application prints and opens the
resulting URL. Stop it with Ctrl+C.

An internet connection is required for the OpenStreetMap background and OpenSeaMap
seamarks. The application and coastal-distance overlays are embedded locally; without
internet access the background may show blank tiles and seamarks may be missing.
The Seamarks checkbox hides/shows only the symbols, not the blue zones. A tile-load
warning does not disable local controls; toggle Seamarks off/on to retry after
connectivity returns. Offline tile packaging is not supported or planned.

## Build and test

Full testing requires a supported Go compiler (module minimum 1.26), Python 3 with
GDAL 3.10+ bindings, ShellCheck, and supported Node.js 22+ with npm. Browser tests
use the pinned Playwright test runner and matching Chromium. Security checks
use govulncheck. The shared Go and Node SDKs currently used for validation are
1.27.4 and 26.14.0.
Python/GDAL are needed for tests even without regenerating data.
Building or running the application alone needs only Go. See the
[prerequisite instructions](PROJECT_SETUP.md#gis-maintainer-prerequisites) and
[shared SDK selection](docs/MAINTENANCE.md#shared-sdk-selection).

On Linux, install the browser test dependencies if needed, then run the checks
and build the release binaries:

```bash
./scripts/browser-deps.sh install
./scripts/browser-deps.sh chromium
./scripts/test.sh
./scripts/test-browser.sh
./scripts/security-check.sh
./scripts/smoke-test.sh
./scripts/build-release.sh
```

The explicit release build writes ignored `dist/` outputs:

- `adriatic-map-linux-amd64`
- `adriatic-map-linux-arm64`
- `adriatic-map-windows-amd64.exe`
- `SHA256SUMS`

See [maintenance and monthly checks](docs/MAINTENANCE.md) for scanner installation,
deterministic versus live tests, dated results, and replacing an old running binary
after a Go update. Browser/smoke tests use disposable `.build/test-build.*` binaries
and do not update `dist/`; their process runners require Node.js 22+ on Linux.
Run browser tests sequentially because screenshots/logs use shared artifact paths.

On Windows PowerShell with Go installed:

```powershell
.\scripts\build-windows.ps1
.\dist\adriatic-map-windows-amd64.exe
```

Release binaries contain the UI and all five overlay datasets and require no database
or Python.
The basemap and seamarks require internet access. Planning and deeper setup are
documented in [PROJECT_SETUP.md](PROJECT_SETUP.md).

## Regenerate geographic data

End users do not need GIS software. Maintainers regenerating the overlays need Python
3, GDAL 3.10+ with matching Python bindings, `curl`, and about 1 GB for the ignored
source archive:

```bash
./scripts/download-data.sh
./scripts/test-gis.sh
./scripts/generate-data.sh "SOURCE LAST-MODIFIED TIMESTAMP"
```

The download helper never overwrites an existing source archive. The generation
metadata records its size and SHA-256 checksum, source and retrieval timestamps,
tool versions, projection, buffer and simplification parameters, output bounds,
area, validation samples, and measured projection error. `scripts/test.sh` performs
the full source-to-output validation when the ignored source archive is present. See
[docs/DATA.md](docs/DATA.md) for the exact method.

Generation now stages and validates the complete five-band set before publication,
retaining the previous dataset under ignored `data/work/`. If interrupted, do not
delete that work or restore files automatically; follow the
[publication/recovery procedure](docs/DATA.md#publication-and-recovery).

Generation prints the active band and GIS phase as work progresses. After every band,
it reports generation, validation, and combined elapsed time; a final line reports the
total time for all five bands. Individual source polygons are not logged because the
pipeline processes thousands of them as aggregate geometry.

A user-validated complete regeneration on the documented Linux system took 7 minutes
22 seconds. Actual time depends on CPU and storage performance.

The 925 MB raw archive was retained inside this project at
`data/raw/land-polygons-split-4326.zip`, not in a temporary directory. It is
deliberately ignored by Git and is not included in a fresh clone. Its current local
presence was not checked by the documentation audit. The tracked
[raw-data guide](data/raw/README.md) records its URL, timestamps, exact byte size,
SHA-256, format, license, and rolling-snapshot caveat. The five reviewed derived
overlays total about 5.4 MB under `data/generated/`; they are intentionally tracked
and are not placeholders.

## Distance presets and legal context

The chosen bands match distance limits used for Croatian boat and yacht navigation
areas in Article 37 of the regulation referenced when these presets were documented.
The recorded official sources are below; the documentation audit did not recheck
current law or the Ministry's listing:

- [Official Croatian Ministry legal-source listing](https://mmpi.gov.hr/more-86/upisnik-brodova-republike-hrvatske/upute-za-upis/pravni-izvori-24663/upis-plovila/25288)
- [Official Gazette regulation, Article 37](https://narodne-novine.nn.hr/clanci/sluzbeni/2020_01_13_223.html)
- [Official Gazette 2020 amendment](https://narodne-novine.nn.hr/clanci/sluzbeni/full/2020_04_52_1047.html)

This map does not establish which limit applies to a vessel or skipper. Registration,
technical category, issued documents, qualifications, weather/time restrictions,
local rules, and current official sources must be checked separately.

Inspection reports a band such as “more than 3 NM and within 6 NM,” not an exact
distance. A point outside every marine overlay may be more than 20 NM from mapped
land, on land, or outside the covered region.

Changing distance clears the inspection result and marker; click again to inspect
against the new selection. While a zone loads, the previous zone remains visible
with its previous badge and metadata, and inspection is paused. If loading fails,
the selector returns to the last successfully loaded zone and an error is shown.

OpenSeaMap supplies a nautical-symbol overlay, not certified navigation data or an
independent coastline source. See [the assessment](docs/DATA.md#openseamap-assessment)
for its usefulness and limits.

## AI assistance

This project is being designed and developed with assistance from OpenAI Codex and
other AI tools. AI-produced changes remain subject to human review, testing, data
license compliance, and the navigation disclaimer above.
