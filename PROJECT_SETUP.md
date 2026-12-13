# Project setup and workflow

This file records the approved and implemented setup.

## Development Continuation / Last Working Context — 2026-11-13

- **Last worked on:** Default-on Seamarks, band/inspection fixes, and mobile control layout;
  then 0.3.2 added recoverable five-band generation, isolated test builds, and interaction regressions.
- **Where we stopped:** 0.3.2 passed GIS/smoke checks and 48 browser cases; accepted overlays stayed unchanged.
  No coastline replacement started. Native Windows and user-instance acceptance remain open; see [CHANGELOG.md](CHANGELOG.md).
- **Intended next steps:** The latest feature intention was to assess route-viewer's OpenFreeMap ocean/coastline
  approach for better visual coastline, all five 1/3/6/12/20 NM bands, and existing click-to-check analysis.
  Compare sources and discuss the approach before implementation; route-viewer stays read-only, with no approved
  source replacement, exact-distance tool, or map-stack change. Then complete outstanding manual checks; see [TODO.md](TODO.md).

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

Follow the installed coding skill and `AGENTS.md`. The Go and Node helpers use
[shared SDK selection](docs/MAINTENANCE.md#shared-sdk-selection). Execution work uses the validation gates in
`docs/MAINTENANCE.md`. Documentation-only work uses document/diff review without
builds, tests, installs, deployments, or version bumps unless separately authorized.
An answer-only request does not authorize edits. Current user restrictions also
override the usual per-pass commit/push workflow.

Keep each routine command separate. Existing helper approvals apply only within
their reviewed scope; materially changed targets or side effects require review.
Do not bypass permission denials with another command wrapper or tool.

## Continuation baseline and document map

The 2026-11-13 documentation audit found local HEAD at `706c0b8` (0.3.2, 2026-09-12)
and a clean starting working tree. The accessible conversation records its successful
push to `origin/main` after the user's explicit request. This is historical push
evidence, not a fresh remote check or proof of a published GitHub Release. No commit,
push, tag, release publication, or application-version change belongs to this audit.

The development continuation note above identifies the last implementation work and
feature direction. The accepted data is still the 0.2.2 generation. Maintenance and
tooling-policy follow-ups are tracked separately in `TODO.md`; they are not the next
feature goal. No further unfinished approved feature implementation was identified
in the accessible history; unavailable conversation cannot be certified complete.

| Topic | Authoritative document |
| --- | --- |
| Agent restrictions, scope, and exceptions | `AGENTS.md` plus the installed skill |
| User-facing behavior and running the app | `README.md` |
| Architecture, rationale, and non-goals | `PROJECT_OUTLINE.md` |
| Setup, continuation, manual acceptance, and Git workflow | `PROJECT_SETUP.md` |
| Source provenance, geometry method, and publication recovery | `docs/DATA.md`, with `data/raw/README.md` for the retained archive |
| Tool selection, recurring checks, deployment, and dated evidence | `docs/MAINTENANCE.md` |
| Open work and unresolved decisions | `TODO.md` |
| Completed decisions and chronological history | `FINISHED_TASKS.md` and `CHANGELOG.md` |
| Redistribution terms | `LICENSE`, `THIRD_PARTY_NOTICES.md`, and `data/generated/NOTICE.md` |

`INITIAL_PROMPT.md` is immutable historical intent, not current implementation
authority. Old counts, tool versions, and superseded plans in the history are dated
records. Ignored test reports and chat summaries are supporting evidence, not a
replacement for these documents.

This audit read all project Markdown listed above, including the full task/changelog
archives, and the license. It compared them with the visible conversation, supplied
continuation summaries, and prior review/subagent results available in that context.
Some early implementation turns and independent historical sessions were unavailable;
no general session-history retrieval tool or history-bearing resource was exposed.
Private account archives and unrelated repositories were not searched. Source,
configuration, raw data, installed tool versions, binaries, and running services were
not inspected or revalidated. The dated execution results remain historical evidence.

For a fresh checkout, preserve the separately held raw source archive if exact
regeneration of the accepted snapshot matters: Git contains its provenance and small
derived outputs, not the 925 MB input. A future download from the rolling URL may
have different contents. Verify the retained archive against `data/raw/README.md`
before future generation; this audit did not check its current presence or checksum.
Retain any interrupted publication and prior datasets according to `docs/DATA.md`;
do not treat them as disposable caches. Do not copy private agent/session state into
the public repository. Re-establish authorized access on a new machine/account
without publishing authentication material or assuming old command approvals persist.

Resume by reading the documents above, confirming current task authority and Git
state, and resolving tooling selection before execution. Follow `TODO.md` priorities;
do not repeat the three completed proposals or revive rejected features. Audit edits
are initially local and uncommitted by request: they must be preserved by the owner
before relying on a fresh clone as the complete handover.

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
tests use `./scripts/browser-deps.sh install` and
`./scripts/browser-deps.sh chromium`. The release script cross-builds Linux amd64,
Linux arm64, and Windows amd64 into ignored `dist/` and writes `SHA256SUMS`.
The server requires a loopback address and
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
compiler/build information for all three targets. Browser and smoke helpers build into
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

GIS publication uses POSIX file locking and requires Linux libc and filesystem
support for `renameat2(RENAME_NOREPLACE)`. This does not change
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

The following version labels identify the introduction of each behavior. Perform
the pending manual checks against the current candidate, not an older binary. The
0.3.2 deterministic browser coverage is recorded separately in `docs/MAINTENANCE.md`;
it does not imply that these targeted human checks have been reported complete.

For the corrections introduced in 0.2.2, manually check:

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

Reload open tabs after replacing a running binary. Since 0.3.5, local assets
revalidate and data fetches explicitly bypass earlier freshness lifetimes.
The automated application-handler tests
use a mock DOM/Leaflet environment. Version 0.3.1 additionally provides actual
Chromium source-run and release tests with synthetic tiles and screenshots;
see `docs/MAINTENANCE.md` for scope and remaining manual checks.

For the Seamarks behavior introduced in 0.3.0, also check that it starts checked on
every page load, shows symbols when zoomed into a mapped harbour/coastal area, and can be hidden without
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

For an authorized release, run the standard validation and commit the reviewed
source. Rebuild from that clean commit and check the artifacts before pushing
and publishing. Run each step separately from the project root:

```bash
./scripts/build-release.sh
./scripts/github-release.sh check
./scripts/security-check.sh binaries
git push origin main
./scripts/github-release.sh publish
./scripts/github-release.sh verify
```

The GitHub CLI helper requires authenticated access to the configured public
repository and uses the application version for the tag. `check` is local and
read-only. `publish` verifies that the built commit is on remote `main`, creates
the tag at that commit, and uploads the three executables and checksum manifest.
It checks for the exact lightweight tag and refuses to move an existing tag.
An annotated or conflicting tag requires manual review. `verify` compares the tag commit and the
published asset digests with the local files. A bare helper invocation prints
usage and is the stable approval entry point.

## Git repository

The repository uses `main`, is connected to the public GitHub `origin`, and is pushed
after each tested coherent pass when authorized for the current task. Explicit
no-commit/no-push requests override that workflow. Generated release binaries remain
ignored. Publish them through the release helper when requested.
