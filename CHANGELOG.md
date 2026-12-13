# Changelog

All notable code, data, documentation, and workflow changes are recorded here.

## 0.3.5 - 2026-12-13 17:57 CET

- Build all three targets with Go 1.27.5, which includes standard library
  security fixes. The minimum Go version for source builds remains 1.26.
- Keep the server on this computer by accepting loopback addresses only.
  Custom ports and automatic port selection still work. Add request and
  response timeouts and revalidate local data and assets after upgrades.
- Keep the zoom controls clear of the navigation notice on small screens.
  All five coastal zones and their calculation method are unchanged.
- Protect downloads and GIS publication from collisions and interruptions,
  record retrieval times independently of file timestamps, and restrict the
  validation command to read-only checks of supported distances.
- Harden Windows output checks and GitHub release verification. Add scanner,
  release and recovery tests and update development-only Playwright to 1.66.0.

## Maintenance - 2026-12-13 16:44 CET

- Prefer the govulncheck build matching the selected Go SDK. Add a bounded
  `binaries` scan mode, separate reports and regression tests. Record the
  0.3.4 findings in `docs/MAINTENANCE.md`. Application and release files unchanged.

## Documentation - 2026-12-05 16:53 CET

- Replace the README's v1 heading with Features. Document the public clone and
  distinguish executable downloads, Go-only builds, and maintainer validation.

## 0.3.4 - 2026-12-05 16:35 CET

- Build with Go 1.27.4 and validate with Node.js 26.14.0 from the shared SDK
  directory. The Go module still supports 1.26. Update the development-only
  Playwright test runner to 1.65.2 with matching Chromium.
- Add a Linux ARM64 build alongside Linux x64 and Windows x64, with a SHA-256
  manifest for all three downloads. All executables embed the UI and coastal
  zones. Linux x64 has runtime coverage; ARM64 and Windows are cross-built.
- Document download and startup in the README. Add a reusable GitHub CLI
  helper that checks the source commit, binary targets, and checksums, then
  publishes and verifies the tagged release.

## 0.3.3 - 2026-11-20 08:47 CET

- Use the installed Go 1.26.11 SDK for Linux development and the Linux/Windows
  release binaries. Keep the module minimum at Go 1.26. This compiler update
  includes the fixes listed in the [Go release history](https://go.dev/doc/devel/release).
- Share SDK selection across shell helpers. Prefer the highest patch in the module
  series from the shared SDK directory, with a portable fallback to Go on PATH.
  Add regression coverage for patch ordering, incomplete and prerelease SDKs,
  other series, and fallback.
- Exclude repository agent state directories from Git under the current coding rules.
- Check for a loaded tile at the expected zoom level in the browser suite so
  retained lower-zoom tiles do not hide a successful zoom.

## Documentation - 2026-11-13 11:39 CET

- Audited accessible project history and documentation for continuation without the
  old chat. Added an authoritative document map, the 0.3.2 completion/push baseline,
  history-access limits, and preservation guidance for the ignored source snapshot.
- Confirmed installed coding skill/reference revision 2026-11-08.2. Recorded the
  unresolved shared Go/Playwright transition while preserving the last validated
  project workflow, existing safety exceptions, and immutable initial prompt.
- Marked the October maintenance target overdue, kept September scan/test evidence
  dated, and clarified current-build manual checks and deferred coastline scope.
  Added conservative executable rollback guidance without performing a rollback.
- Documentation-only: no source/configuration/data inspection, runtime validation,
  install, build, test, deployment, shared-skill edits, staging, commit, or push.
  No new source, runtime feature, dependency, or application-version change; 0.3.2
  remains the recorded implementation baseline.

## 0.3.2 - 2026-09-12 19:00 CEST

- Implemented the three accepted workflow proposals: isolated temporary smoke/browser
  builds; coherent five-band GIS staging/publication with retained previous data and
  explicit recovery; and expanded keyboard/loading/error/race browser regressions.
- Shared test-process ownership now handles failed startup, exited launchers,
  repeated signals, and in-flight directory allocation; checks verify closed owned
  listeners and preservation of unrelated services and release artifacts.
- Added path/collision/symlink/free-space preflight, atomic individual output writes,
  complete-set validation and catalog generation, and a durable publication journal.
  Preserved readable progress/timing; documented the two-rename availability window
  and Linux/POSIX maintainer prerequisite. No raw or accepted overlays were modified.
- Clarified the future coastline goal as better visuals, all five distance bands,
  and inspection/analysis; no source replacement, exact-distance feature, or runtime
  map-stack change in this pass. Moved the three completed proposals out of TODO.
- Application version is 0.3.2; production map behavior and dependencies are unchanged.
  Passed standard checks, 31 GIS tests, 48 deterministic browser cases, six helper
  lifecycle cases, 13 handler cases, five tooling cases, 1,353 raw-source classifications
  with zero mismatches, both release builds, and Linux runtime smoke. See
  `docs/MAINTENANCE.md` for evidence limits and remaining manual checks.

## Documentation - 2026-09-12 18:41 CEST

- Aligned project instructions and setup/maintenance guidance with installed coding
  skill revision 2026-09-12.2, including task modes, current capability/permission
  checks, helper approval scope, safe staging, and evidence boundaries.
- Preserved project-specific simplicity, English-only text, licensing, cache
  exceptions, historical results, and the read-only route-viewer reference boundary.
- Retained the existing coastline TODO; explicitly left display-versus-preprocessing
  scope undecided. Recorded general user acceptance of the new 0.3.1 build without
  closing targeted health/scenario or native Windows checks.
- Proposed test-build isolation, helper/GIS failure-path checks, and interaction
  regression reviews for future authorized work; no implementation or fresh scans.
- Documentation-only review: no code/configuration inspection, build, test, install,
  deployment, commit, or push. Application version remains 0.3.1.

## 0.3.1 - 2026-09-12 16:55 CEST

- Added a durable monthly tooling/security review policy and dated results; verified
  supported Go patches 1.26.8/1.27.1 and retained the module minimum at 1.26.
- Added project-local pinned Playwright/lockfile and matching cached Chromium,
  real source-run/release desktop/mobile tests, screenshots, synthetic tile/failure
  fixtures, process-group cleanup, and separate opt-in live-provider checks.
- Fixed panel-covered zoom buttons and scale/disclaimer overlap exposed by browser
  testing; keep controls accessible on short mobile screens.
- Added Go Linux/Windows vulnerability checks and npm audit including dev dependencies,
  with non-clean handling of failed/offline scans and synthetic gate regressions.
- Added ShellCheck, explicit empty shell assignments, Go format checks, Leaflet
  SHA-256 verification, lockfile consistency, and compiler/runtime version evidence.
- Documented root-only deployment, scanner coverage limits, ignored browser artifacts,
  and manual replacement of old binaries. No geographic data was regenerated.
- Passed full standard tests (including 1,353 source classifications), 18 deterministic
  browser cases, three separate live-provider checks, both Go security target scans,
  npm audit with zero findings, both release builds, and Linux runtime smoke.

## 0.3.0 - 2026-09-09 18:18 CEST

- Added the user-approved OpenSeaMap Seamarks layer, enabled on every page load with
  an independent English on/off toggle and explicit internet-access notice.
- Render seamark tiles above the distance zones and below inspection markers without
  intercepting clicks or altering any precomputed land-distance data.
- Preserve OpenSeaMap attribution and its stated CC BY-SA 2.0 tile-license link;
  extend only the image CSP to the documented HTTPS tile host.
- Show a quiet tile-failure warning with off/on retry while local controls remain
  usable; request viewport tiles without prefetching or a persistent tile archive.
- Added four seamark-handler tests and an embedded HTML/CSP regression test, and
  documented source/terms, layer limitations, online requirements, and manual checks.
- No geographic regeneration was needed; the corrected 0.2.2 data is unchanged.
- Passed the full suite (14 GIS tests, 11 UI-handler tests, all five source checks,
  Go tests/vet), Linux/Windows builds, and the Linux free-port runtime smoke test.
  Rendered-browser and Windows runtime validation remain manual.

## 0.2.2 - 2026-09-09 18:14 CEST

- Fixed failed distance changes so the previous geometry retains its correct badge,
  metadata, and selector value; initial failures show no claimed loaded zone.
- Clear inspection results and markers when switching bands, invalidate pending
  inspections, and ignore inspection clicks during a distance load.
- Added seven dependency-free application-handler regression tests covering defaults,
  successful/failed/racing loads, retry, and stale inspection state.
- Clip in geographic coordinates after metric simplification; regenerate all five
  overlays from the unchanged ignored source and add 19 edge samples per band.
- Fixed a rounding self-intersection caught during regeneration with topology-safe
  precision and validation of serialized GeoJSON; added synthetic regression coverage.
- Record the updated method, library versions, statistics, checksums, and 7m 49s
  generation/validation run. All 1,353 source classifications passed.
- Document GDAL 3.10+ and test dependencies, add fail-fast GIS prerequisite checks,
  and explicitly report skipped JavaScript tests when Node.js is unavailable.
- Record the OpenSeaMap assessment and user's approval for a separate default-enabled
  display-only seamark integration pass. No seamark layer is included in 0.2.2.
- Preserve Windows runtime and new rendered-browser checks as manual validation.
- Passed 14 synthetic GIS tests, seven application-handler tests, real-data JavaScript
  samples, Go tests/vet, both release builds, and the Linux free-port runtime smoke test.

## Documentation and validation - 2026-08-22 22:32 CEST

- Recorded the user's successful full five-band regeneration on Linux, completing in
  7m 22s with readable progress/timing output and zero validation mismatches.
- Preserved the regenerated metadata audit timestamps; overlay geometry, areas,
  checksums, and all other metadata remained unchanged.
- Confirmed internet access is required only for the OSM background map; the local
  application and simplified precomputed overlays remain embedded.
- Finalized the decisions against offline basemap packaging, a rock/seamark layer,
  tiled/alternate overlay detail levels, dynamic coastline updates/a database, and
  exact on-click distance calculations.
- No application behavior or geometry changed, so the version remains 0.2.1. Windows
  runtime testing remains the only active TODO.

## 0.2.1 - 2026-08-22 20:29 CEST

- Added visible, flushed phase progress while each coastal-distance band loads source
  land geometry, constructs and simplifies its marine zone, and writes output.
- Added a blank line between bands, generation and validation timings for each band,
  combined per-band timing, and total elapsed time for all five bands.
- Changed the default overlay color from amber to `#0e0af5` and added readable light
  or dark text selection for the color-backed distance badge.
- Recorded the user's successful Linux testing of the five zones, color selection,
  and opt-in point inspection; Windows runtime validation remains open.
- Bumped the application version from 0.2.0 to 0.2.1.

## 0.2.0 - 2026-08-22 20:01 CEST

- Added independently generated and validated 1/3/6/12/20 NM marine overlays from the
  reviewed coastline snapshot, with 6 NM retained as the default.
- Added distance selection, synchronized native color-picker and validated hex color
  controls, plus an explicitly toggled point inspector that is off by default.
- Added approximate precomputed-band classification and selected-overlay membership;
  inspection does not claim an exact or legally determinative distance.
- Generalized the GIS generator and validator for every supported distance, added an
  embedded overlay manifest, and expanded standard tests and runtime smoke checks to
  cover all five datasets.
- Fixed closed-ring point containment so a repeated polygon endpoint cannot cause
  unrelated locations to be classified as polygon-boundary hits.
- Recorded exact output sizes, areas, checksums, source-to-output validation totals,
  Croatian regulatory context, limitations, and the deliberately excluded optional
  complexity in project documentation.
- Bumped the application version from 0.1.2 to 0.2.0.

## Documentation - 2026-08-22 17:53 CEST

- Established the provisional project documentation structure and planning gate.
- Recorded the proposed Go/frontend/Python-GIS architecture, public-repository safety,
  geographic data workflow, licensing split, validation expectations, and AI credit.
- Added a conservative `.gitignore` proposal for secrets, local state, raw geographic
  downloads, GIS intermediates, Python caches, and build artifacts.
- Preserved the original supplied project brief as historical context.
- No application code, generated GIS data, Git repository, commit, or remote was made.

## Documentation - 2026-08-22 18:08 CEST

- Established English as the exclusive language for UI, documentation, code, comments,
  notices, and project-maintained text.
- Replaced unnecessary Croatian place-name lists and local terminology with broader
  English regional descriptions, including in the user-authorized initial brief.
- Replaced the Croatian navigation warning with an English informational-use notice.
- Added the full GNU GPL v3 license text for original project content under
  GPL-3.0-or-later and retained ODbL governance for OSM inputs and generated
  OSM-derived data.
- No application code, Git initialization, commit, or push was performed.

## Documentation - 2026-08-22 18:17 CEST

- Cleared the planning gate and recorded the approved Go/Leaflet/Python-GDAL v1
  architecture, online basemap model, coastline-only land source, generated-data
  policy, versioning, and per-pass commit workflow.
- Converted the TODO from unresolved decisions to active implementation work.
- No application code was included in this documentation checkpoint.

## 0.1.0 - 2026-08-22 18:32 CEST

- Added a small standard-library Go server with embedded browser and data assets,
  graceful shutdown, automatic browser launch, and a health/version endpoint.
- Added the responsive English Leaflet UI with pan/zoom, fixed 6 NM display, overlay
  toggle, opacity slider, full-Adriatic and Dalmatia views, visible OSM attribution,
  generation status, and informational-use warning.
- Vendored checksum-verified Leaflet 1.9.4 under its BSD 2-Clause license.
- Added a deliberately empty placeholder overlay so no invented geometry is displayed
  before the reproducible GIS output is ready.
- Added repeatable tests, vet/check workflow, Linux/Windows amd64 builds, JavaScript
  syntax validation, and a successful loopback server smoke test.

## 0.1.1 - 2026-08-22 18:38 CEST

- Added the reproducible Python/GDAL pipeline for safely margined OSM land selection,
  geometry repair/dissolve, freshwater-hole filling, custom metric projection, exact
  11,112 m buffering, land subtraction, final clipping, simplification, WGS84 export,
  and detailed source/accuracy metadata.
- Added safe source download/generation helpers and integrated five synthetic GIS tests
  into the standard test workflow.
- Verified metric projection distortion at representative Adriatic samples is
  0.076324%, below the 0.5% gate.
- Documented the 925 MB source archive, maintainer prerequisites, fixed v1 parameters,
  ignored raw-data workflow, and regeneration commands.

## 0.1.2 - 2026-08-22 18:57 CEST

- Replaced the empty placeholder with the reviewed 1.1 MB Adriatic 6 NM marine
  overlay generated from the current OSM-derived coastline land polygons.
- Added source-to-output validation for 252 regional grid points, open sea, land, a
  Dalmatian corridor, and retention of a coastal zone around a small source islet.
- Recorded the source URL, published and retrieval timestamps, archive size and
  SHA-256, Python/GDAL/PROJ versions, processing parameters, output statistics,
  projection error, and validation results in shipped metadata.
- Added the ODbL generated-data notice to the embedded application, exposed data and
  method links in the UI, and integrated full validation into generation and routine
  tests whenever the ignored source archive is locally available.
- Documented the reviewed snapshot, measured accuracy, known limitations, build/run
  workflow, and remaining user browser-validation checklist.
- Rebuilt Linux amd64 and Windows amd64 executables and smoke-tested the Linux binary,
  including its health response, security headers, UI, exact embedded overlay,
  metadata, data notice, version, and clean shutdown.

## Documentation and workflow - 2026-08-22 19:18 CEST

- Recorded the user's successful Linux visual review, acceptance of the simplified
  overlay, and successful responsive-layout check using browser mobile emulation;
  retained Windows runtime testing as the only release-validation item.
- Documented that the reusable 925,340,242-byte raw archive remains inside the project
  under ignored `data/raw/`, while the reviewed 1.1 MB generated overlay is tracked
  runtime data rather than a placeholder.
- Added a tracked raw-data guide with the source URL, timestamps, exact size, SHA-256,
  format, license, regeneration path, and warning that the publisher URL is a rolling
  snapshot.
- Standardized normal agent/operator work on checked-in commands, recorded module-based
  Python invocation and free-port rules, and added run and self-cleaning smoke-test
  helpers so routine work does not require ad hoc shell command chains.
- Required approved Git, test, build, and helper commands to run as separate tool calls
  rather than being joined with shell control operators that trigger redundant approval.
- Added requested overlay-color and precomputed distance-selector follow-ups and kept
  the remaining original optional features explicitly documented.
