# Project setup and workflow

This file records the approved and implemented setup.

## Known repository details

- Local root: `/home/luka/dev/adriatic-map`
- Intended public GitHub remote: `git@github.com:luxzg/adriatic-map.git`
- Intended default branch: `main`
- Repository initialized on `main`, with the public `origin` configured and pushed
- Initial tools (2026-08-22): Git 2.53.0, Go 1.26.0, Python 3.13.12, GDAL 3.12.3
- GIS regeneration tools (2026-09-09): Python 3.14.7, GDAL 3.13.3, PROJ 9.8.1
- Tooling review (2026-09-12): Go 1.26.8, Node 22.23.2, npm 10.9.8, ShellCheck
  0.11.0, govulncheck 1.8.0, Playwright 1.63.0. See the durable
  [maintenance workflow and results](docs/MAINTENANCE.md).
- GeoPandas/Shapely/pyproj are not required; use the GDAL bindings directly
- Project language: English exclusively
- Project license: GPL-3.0-or-later, excluding third-party and OSM-derived material
  governed by its own stated license

## Repository layout

```text
/
  cmd/adriatic-map/       # tiny Go server
  web/                    # HTML/CSS/JS and locally vendored frontend assets
  data/
    generated/            # reviewed distributable overlays + metadata (tracked)
    raw/                  # source downloads (ignored)
    work/                 # intermediates (ignored)
  tools/                  # Python GIS generation code
  scripts/                # repeatable build/test/data/release helpers
  docs/DATA.md
```

The five reviewed generated overlays total about 5.4 MB and are tracked with their
metadata, a runtime manifest, and an ODbL notice. Raw OSM downloads, local
environments, build outputs, secrets, and intermediates are ignored by `.gitignore`.

## Current task workflow

Follow the installed coding skill and `AGENTS.md`; the documentation alignment
baseline is revision 2026-09-12.2. Execution work uses the relevant validation gates
in `docs/MAINTENANCE.md`. Documentation-only work uses document/diff review without
builds, tests, installs, deployments, or version bumps unless separately authorized.
An answer-only request does not authorize edits. Current user restrictions also
override the usual per-pass commit/push workflow.

Keep each routine command separate. Existing helper approvals apply only within
their reviewed scope; materially changed targets or side effects require review.
Do not bypass permission denials with another command wrapper or tool.

## Initial implementation sequence (completed; historical)

1. Keep these docs synchronized with implementation and verify license/data notices.
2. Initialize Git on `main`; configure and verify the supplied `origin`; review and,
   if approved, publish a separate docs/license-only initial commit.
3. Implement one small vertical slice: server, map, placeholder/test overlay loading,
   and controls, without claiming GIS correctness yet.
4. Implement the reproducible GIS pipeline and tests against the available Python
   GDAL bindings; document any additional prerequisites before requiring them.
5. Generate and inspect the real overlay; record source metadata and validation.
6. Run format, automated tests, Go builds for Linux/Windows, and runtime smoke tests.
7. Update docs/status/changelog, review the full diff, then commit and push each
   coherent pass as requested.

The commands below have checked-in helpers and prior local validation recorded in
the changelog. Reading or updating these docs does not rerun that validation.

## Verified application commands

```bash
./scripts/test.sh
./scripts/test-gis.sh
./scripts/download-data.sh
./scripts/generate-data.sh "SOURCE LAST-MODIFIED TIMESTAMP"
./scripts/validate-data.sh
./scripts/validate-data.sh 1
./scripts/validate-data.sh 20
./scripts/build-release.sh
./scripts/run.sh
./scripts/run.sh -listen 127.0.0.1:9000
./scripts/run.sh -listen 127.0.0.1:0
./scripts/smoke-test.sh
./scripts/tooling-report.sh
./scripts/security-check.sh
./scripts/test-browser.sh
```

The test script uses ignored project-local Go build/module caches, runs synthetic GIS
tests, validates all five tracked overlays against the raw source when it is available,
runs all Go tests and `go vet`, tests the point-in-overlay logic, real band samples,
and application event handlers when Node.js is available, and checks the working
diff for whitespace errors. A missing Node.js prints an explicit skip warning;
install supported Node.js 22+ for full validation. ShellCheck is required alongside
POSIX syntax checks; Go formatting is checked without modifying files. Browser
tests separately require `npm ci` and `npx playwright install chromium`. The
release script cross-builds Linux amd64 and Windows amd64 binaries into ignored
`dist/` and prints SHA-256 checksums. The server binds only to loopback by default and
opens the system browser; use `-open=false` in automated or headless environments.

The data-generation helper separates each band with one blank line, identifies the
active GIS phase, reports generation and validation time for each band, and reports
total elapsed time after all five bands complete. Timing uses a monotonic clock,
whole seconds for the orchestration and tenths of a second for internal GIS phases.
All bands and metadata are staged and validated before publication; see
`docs/DATA.md` for retained prior datasets and explicit interruption recovery.

The user ran and accepted the complete helper on Linux on 2026-08-22. All five bands
generated and validated in 7m 22s with zero validation mismatches. Overlay geometry and
statistics remained unchanged; only generation/validation audit timestamps changed.

Use these helpers instead of ad hoc command chains for normal work. The run helper
passes application flags through unchanged, so the listen address is configurable and
no test needs to assume that a fixed port is free. The smoke helper builds the release
binaries, starts the Linux binary on port `0`, verifies all embedded runtime resources,
compares every served overlay byte-for-byte with its tracked file, and shuts down.
It also verifies runtime health matches the built version. The builder prints the
compiler/build information for both targets. Browser and smoke helpers now build into
unique ignored `.build/test-build.*` directories, clean them up on success/failure/
interruption, and never write `dist/`. Their Linux process-group runner requires
Node.js 22+. Only `build-release.sh` writes release binaries to `dist/`; do not use
a user-deployed tree for testing. Browser invocations remain sequential because
screenshots and logs share `.build/browser/` paths.

The internal `build-release.sh --test-output EXISTING_TEST_DIRECTORY` mode accepts
only an existing direct, non-symlink `.build/test-build.*` directory created by the
test runner, with no existing binary destinations. Ordinary users should invoke
the smoke/browser helpers rather than construct this internal path themselves.

Python GIS code uses package-relative imports. Invoke it through the checked-in helpers
or from the repository root as `python3 -m tools.<module>`; direct file invocation can
break those imports.

## GIS maintainer prerequisites

The pipeline uses Python's GDAL/OGR bindings directly and does not require GeoPandas,
Shapely, pyproj, a database, or a Python virtual environment. Python 3 and **GDAL
3.10 or newer with matching Python bindings and GEOS support** are required for
both the standard tests and generation. `Geometry.GeodesicLength()` was introduced
in [GDAL 3.10](https://gdal.org/en/stable/api/vector_c_api.html).

The generation/publication coordinator uses POSIX file locking and same-filesystem
directory renames; its supported maintainer workflow is Linux. This does not change
the standalone application's Linux/Windows targets.

On Debian/Ubuntu releases whose repositories provide GDAL 3.10+, install missing
prerequisites manually:

```bash
sudo apt install gdal-bin python3-gdal curl
```

Ubuntu 24.04's stock [GDAL package is 3.8.4](https://packages.ubuntu.com/noble/python3-gdal)
and does not meet this requirement. Use a distribution/repository supplying matching
GDAL 3.10+ libraries and bindings; do not mix a newer Python binding with older system
libraries. This project does not install or upgrade system GIS tools automatically.

Check the installed bindings from the repository root:

```bash
python3 -m tools.check_gis
```

All GIS/test helpers run this check before processing data. It fails early with a
clear diagnostic if the bindings are missing or too old.

The pipeline was originally validated on Linux with Python 3.13 and GDAL 3.12;
version 0.2.2 was regenerated with the tool versions recorded in its metadata. End users
running a release binary need none of these tools. The source download is about 925 MB
as of 2026-08-22 and is stored at the ignored project path
`data/raw/land-polygons-split-4326.zip`; generation intermediates belong under ignored
`data/work/`. The tracked `data/raw/README.md` retains exact provenance while leaving
the reusable large archive out of the public repository.

## Field validation

The user accepted version 0.1.2 on Linux after normal-browser visual inspection. The
overlay, 50 m simplification, and responsive layout—including browser mobile-device
emulation—were considered suitable for this informational application. The user then
accepted version 0.2.0 distance switching, color selection, and opt-in point
inspection on Linux. The Windows binary is cross-built automatically but has not yet
been run on Windows.

On 2026-09-12 the user confirmed that the new 0.3.1 build runs and works. This
general report does not establish the running `/healthz` version or completion of
each targeted checklist below. Preserve those checks until explicitly confirmed.

For the 0.2.2 correction pass, manually check:

1. Enable inspection, inspect a water point, and switch bands. The previous marker
   and classification should clear; another click should use the new band.
2. Switch several bands quickly. The visible geometry, badge, and metadata should
   settle on the last selection.
3. In browser developer tools, disable cache and block
   `/data/adriatic_20nm.geojson` before it has loaded. Selecting 20 NM should show
   an error and restore the previous selector value without relabeling its geometry.
   Unblock the request and retry; it should recover without restarting the app.
4. Inspect 39.03 N, 19.9 E in the 20 NM zone: it should report more than 12 NM and
   within 20 NM. Review the southern extent as well as the usual Dalmatia view.

Use a hard refresh or a new free port after replacing a running binary to avoid
reusing the previous version's cached data. The automated application-handler tests
use a mock DOM/Leaflet environment. Version 0.3.1 additionally provides actual
Chromium source-run and release tests with synthetic tiles and screenshots;
see `docs/MAINTENANCE.md` for scope and remaining manual checks.

For version 0.3.0, also check that Seamarks starts checked on every page load, shows
symbols when zoomed into a mapped harbour/coastal area, and can be hidden without
changing the distance zone. Keep the OpenSeaMap/OSM attribution visible on desktop
and mobile. Enable inspection and confirm symbols do not intercept clicks.
Block `https://t1.openseamap.org/*` with browser developer tools (cache disabled)
to check the tile warning; local band selection and inspection should still work.
Unblock requests and toggle Seamarks off/on to retry.

The seamark integration uses the existing Leaflet runtime, not a new package. Tiles
are loaded directly over HTTPS; the Go server does not proxy or persist them. Both
OSM and seamarks require internet access. Automated tests check the default toggle,
layer order, error isolation, attribution configuration, and narrowly scoped CSP.

## Release model

- Source stays small and public.
- End users download a platform binary containing the UI and reviewed overlay.
- Maintainers need Python/GDAL for tests and geographic regeneration, not for Go
  builds or ordinary application use.
- Release binaries and checksums go in GitHub Releases, not Git history.
- Application version: SemVer from `0.1.0`; docs-only changes do not bump it.

## Git repository

The repository uses `main`, is connected to the public GitHub `origin`, and is pushed
after each tested coherent pass when authorized for the current task. Explicit
no-commit/no-push requests override that workflow. Generated release binaries remain
ignored and are intended for a later explicit GitHub Release rather than Git history.
