# Adriatic Map

Adriatic Map is a small cross-platform web application for exploring the
parts of the Adriatic Sea that are within a mathematically calculated distance of
the nearest exposed land. It provides precomputed **1, 3, 6, 12, and 20 nautical
mile** choices from mainland coasts, islands, and islets represented in published
geographic data.

> **Informational visualization only. Not an official nautical chart or a substitute
> for official navigational data.**

## Download and run

Download the executable for your platform from **Assets** in the
[latest GitHub release](https://github.com/luxzg/adriatic-map/releases/latest).
The executable bundles the map interface and all five distance overlays. You
only need it and a web browser. The OpenStreetMap background and OpenSeaMap
seamarks need internet access. The coastal overlays and local controls still
work when background tiles are missing.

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

The map opens in your default browser. If it does not, open the URL printed by
the executable in its console. Stop the local server with Ctrl+C or close its
console window on Windows.

The release includes `SHA256SUMS` for the three binaries and separate source
archives for the tagged version. To verify the binary you downloaded on Linux,
save `SHA256SUMS` in the same folder and run `sha256sum --ignore-missing -c SHA256SUMS`.
On Windows, run `Get-FileHash -Algorithm SHA256 .\adriatic-map-windows-amd64.exe`
and compare the result with the Windows entry in `SHA256SUMS`.

Release **0.3.5** uses Go 1.27.5. Linux x64 passed automated runtime
and browser tests. Native runtime checks are pending for the Linux ARM64 and
Windows x64 cross-builds.

## Features

- Pan and zoom, with quick views for the full Adriatic and Dalmatia.
- Choose a 1, 3, 6, 12, or 20 NM coastal zone. The default is 6 NM.
- Toggle the coastal overlay and adjust its opacity or color using a color picker
  or hex value.
- Toggle the online OpenSeaMap seamarks, which start enabled on each page load.
  If some tiles fail, turn **Seamarks** off and on to retry.
- Turn on **Inspect point** and select a map location to see its approximate
  distance band and whether it is inside the selected coastal zone. Inspection
  starts off and clears its result and marker when you change distance.

The Go server serves the bundled Leaflet interface and prepared GeoJSON overlays
on your machine. Python and GDAL are used by maintainers to regenerate the data.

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

Install Git and Go 1.26 or newer. From a terminal, clone the public repository
and enter the checkout:

```bash
git clone https://github.com/luxzg/adriatic-map.git
cd adriatic-map
```

On Linux, start the app from the repository root:

```bash
./scripts/run.sh
```

On Windows, use the PowerShell build and run commands below from the same
checkout. The generated distance overlays and Leaflet are already in Git, so
both source workflows work with Go and the files from the clone.

Both the source launcher and the executable default to <http://127.0.0.1:8080/>.
If that port is in use, pass `-listen 127.0.0.1:0` and open the printed URL.
The server accepts only loopback addresses, including `localhost` and `[::1]`.
Use `-open=false` to skip automatic browser launch. After upgrading, restart
the executable and reload any open map tabs.

## Build binaries

Start in the repository root after [cloning the source](#run-from-source).
On Linux with Go installed, build all three release targets:

```bash
./scripts/build-release.sh
```

The three executables listed in [Download and run](#download-and-run) and their
`SHA256SUMS` file are saved in `dist/`.

On Windows x64, open PowerShell in the cloned repository. With Go on `PATH`,
build and run the Windows executable:

```powershell
.\scripts\build-windows.ps1
.\dist\adriatic-map-windows-amd64.exe
```

The PowerShell helper prints the Windows binary's SHA-256 hash. GitHub release
packaging uses the Linux helper to build the full set.

## Test and validate

From the cloned repository root on Linux, use Go 1.26 or newer, Node.js 22 or newer
with npm, ShellCheck, and Python 3 with matching GDAL 3.10+ bindings and GEOS.
Release 0.3.5 was validated with Go 1.27.5, Node.js 26.14.0, and the locked
Playwright 1.66.0 test runner. The shell helpers look for compatible
[shared SDKs](docs/MAINTENANCE.md#shared-sdk-selection) and fall back to `PATH`.

```bash
./scripts/test.sh
./scripts/browser-deps.sh install
./scripts/browser-deps.sh chromium
./scripts/test-browser.sh
./scripts/smoke-test.sh
```

`test.sh` runs the standard checks and validates the overlays against the raw
source archive when it is present. The browser suite tests source and release
modes using synthetic map tiles. Browser and smoke tests use temporary builds.
For tooling setup, online vulnerability checks, and optional live tile checks,
see the [maintenance guide](docs/MAINTENANCE.md). The [project setup guide](PROJECT_SETUP.md)
covers publishing releases and validating a running instance.

## Regenerate geographic data

The checked-in overlays are ready to build and run. On Linux, regenerating
them requires Python 3, GDAL 3.10+ with matching Python bindings and GEOS,
`curl`, Linux `renameat2` support and space for the roughly 925 MB source archive plus staging.
From the cloned repository root:

```bash
./scripts/download-data.sh
./scripts/test-gis.sh
./scripts/generate-data.sh "SOURCE LAST-MODIFIED TIMESTAMP"
```

Replace `SOURCE LAST-MODIFIED TIMESTAMP` with the timestamp of the archive
you are using. The download helper keeps an existing archive at
`data/raw/land-polygons-split-4326.zip`. For a retained archive, use its recorded
provenance. For a new download, record the publisher's timestamp and retain the
generated `.zip.download.json` retrieval record with the ZIP. The upstream
download changes over time. See the
[raw-data guide](data/raw/README.md) and [processing method](docs/DATA.md).

Generation prints progress and elapsed time, validates all five bands before
publishing, and retains the previous dataset under ignored `data/work/`.
Follow the [recovery procedure](docs/DATA.md#publication-and-recovery) for
an interrupted run.

## Distance presets and legal context

The chosen bands match distance limits used for Croatian boat and yacht navigation
areas in Article 37 of the regulation referenced when these presets were documented.
For the regulatory context, consult the official sources and check for updates:

- [Official Croatian Ministry legal-source listing](https://mmpi.gov.hr/more-86/upisnik-brodova-republike-hrvatske/upute-za-upis/pravni-izvori-24663/upis-plovila/25288)
- [Official Gazette regulation, Article 37](https://narodne-novine.nn.hr/clanci/sluzbeni/2020_01_13_223.html)
- [Official Gazette 2020 amendment](https://narodne-novine.nn.hr/clanci/sluzbeni/full/2020_04_52_1047.html)

This map does not establish which limit applies to a vessel or skipper. Registration,
technical category, issued documents, qualifications, weather/time restrictions,
local rules, and current official sources must be checked separately.

Inspection reports a band such as “more than 3 NM and within 6 NM,” not an exact
distance. A point outside every marine overlay may be more than 20 NM from mapped
land, on land, or outside the covered region.

OpenSeaMap supplies a nautical-symbol overlay, not certified navigation data or an
independent coastline source. See [the assessment](docs/DATA.md#openseamap-assessment)
for its usefulness and limits.

## AI assistance

This project is being designed and developed with assistance from OpenAI Codex and
other AI tools. AI-produced changes remain subject to human review, testing, data
license compliance, and the navigation disclaimer above.
