# Finished tasks

This file archives completed, skipped, dropped, and deliberately deferred work. It is
a status record, not a duplicate of the chronological changelog.

## Completed

### 2026-12-13 — Maintenance and 0.3.5 release preparation

- Added SDK-matched scanner selection and separate checks for existing binaries.
- Adopted Go 1.27.5, tightened local serving and cache behavior, improved mobile
  control spacing, and updated the test runner. Added GIS download, publication,
  PowerShell and GitHub release safeguards and regressions.
- See `docs/MAINTENANCE.md` for the previous 0.3.4 findings and validation scope.

### 2026-12-05 — Toolchain update and 0.3.4 release preparation

- Validated Go 1.27.4 and Node.js 26.14.0 from the shared SDKs, the pinned
  Playwright 1.65.2 test runner, and matching Chromium.
- Added Linux ARM64 to the release builds, SHA-256 manifests, and the reusable
  GitHub CLI release helper. Added download and run instructions to the README.
- Ran the standard checks, browser cases, and all four advisory scans. See
  `docs/MAINTENANCE.md` for evidence and `TODO.md` for native runtime checks.

### 2026-11-20 — Shared Go SDK and 0.3.3 compiler update

- Adopted the installed Go 1.26.11 compiler through shared SDK selection for the
  shell workflow. The module minimum is still 1.26.
- Added SDK selection regressions and whole-directory Git exclusions for local
  agent state. The Playwright tooling decision and manual checks remain in `TODO.md`.
- See `docs/MAINTENANCE.md` for dated validation and binary identity checks.

### 2026-11-13 — Documentation handover audit

- Read the critical project documentation and installed skill/reference files;
  confirmed revision 2026-11-08.2. Compared accessible conversation, continuation
  summaries, and prior review results with current docs; recorded unavailable history
  and the documentation-only evidence boundary in `PROJECT_SETUP.md`.
- Added a continuation baseline and document map, clarified preservation of the
  ignored source snapshot, and distinguished the completed 0.3.2 proposals from the
  future coastline assessment. Preserved initial-prompt immutability, deliberate
  non-goals, publication recovery, and existing safety restrictions.
- Flagged overdue maintenance and unresolved shared-tool selection without changing
  dependencies, helpers, or the validated local setup. Clarified pending manual
  checks, dated source statements, and the separate binary rollback procedure.
- Reviewed documentation changes only; no code/configuration/data inspection,
  implementation, runtime validation, installs, shared-skill edits, staging, commit,
  or push. Application version remains 0.3.2; owner preservation of these local
  documentation edits is required before a fresh-clone handover.

### 2026-09-12 — Accepted workflow improvements 0.3.2

- Completed P1 test-build isolation: smoke/browser use owned temporary binaries,
  preserve `dist/`, and share group-wide cleanup with listener-closure verification.
  Synthetic regressions cover failed spawn/command, timeout, orphaned child, repeated
  signals, in-flight allocation, unrelated listeners, and release-file preservation.
- Completed P2 GIS publication safety: complete-set staging/source validation, path
  and free-space checks, atomic file writes, retained prior dataset, durable journal,
  and explicit interrupted-publication resume. Added real tiny five-band generation
  and failure/SIGKILL recovery fixtures; no accepted/raw dataset was changed.
- Completed P2 interaction review: expanded real source/release keyboard, focus,
  loading/error, racing-response, and inspection-cancellation coverage. Existing
  runtime behavior passed; no production UI change was needed. Preserved the old
  handler tests and added two lifecycle cases.
- Recorded the user's coastline goal: improve display, all five band geometries,
  and analysis/click-to-check. The future source/implementation assessment remains
  in `TODO.md`; exact-distance calculations and a new runtime stack were not inferred.
- Included the preceding rulebook-alignment documentation in the same requested
  coherent commit, keeping its distinct history entry. Validation results are
  recorded in `docs/MAINTENANCE.md`; native Windows remains manual.

### 2026-09-12 — Documentation alignment and user feedback

- Reread the installed skill, full rulebook, validation/operations reference, and
  critical project documentation; confirmed skill revision 2026-09-12.2.
- Clarified task modes, current tool/permission checks, helper approval boundaries,
  staging safety, test-output ownership, and evidence limits while preserving the
  small-app exceptions, licensing, non-goals, and historical validation records.
- Preserved the pending coastline reminder and route-viewer's read-only restriction;
  recorded the unresolved display-versus-preprocessing choice, without changing data.
- Recorded the user's report that the new 0.3.1 build runs and works; targeted health,
  scenario, and native Windows checks remain open rather than inferred as complete.
- Added prioritized future helper/regression reviews to `TODO.md`. Documentation
  only: no code/configuration inspection, implementation, build, test, install,
  deployment, commit, push, or application-version change in this pass.

### 2026-09-12 — Tooling, security, and browser workflow 0.3.1

- Verified installed/upstream versions; retained Go's 1.26 minimum and rebuilt both
  platform binaries with Go 1.26.8. No global/system tools or data were changed.
- Added local locked Playwright using already cached matching Chromium, isolated
  source-run/release browser tests, screenshots, and separate opt-in live checks.
- Added Go Linux/Windows reachability scans, npm audit including dev dependencies,
  ShellCheck, integrity/lockfile checks, and synthetic failed-scan regressions.
- Fixed hidden zoom controls and scale/disclaimer overlap found by rendered tests.
- Documented monthly review, installation/downloads, scope gaps, dated scan results,
  root-only deployment, process cleanup, and user-owned binary replacement.
- Passed the full suite, 18 deterministic browser cases, three live-provider checks,
  zero-finding Go/npm scans, both builds, and Linux runtime health/resource smoke.

### 2026-09-09 — OpenSeaMap visual seamarks 0.3.0

- Added the approved default-enabled Seamarks toggle using the existing Leaflet UI.
- Kept symbols independent of generated land-distance geometry and inspection, with
  non-interactive layer ordering, source/license attribution, and online/error notices.
- Added automated default/toggle/ordering/error-isolation and HTML/CSP coverage.
- Passed the full test suite and both release builds; smoke-tested the embedded
  Linux binary on a free port. No browser or Windows runtime was available locally.

### 2026-09-09 — Review corrections 0.2.2

- Addressed the four code/documentation review findings: failed distance state, stale
  inspections, geographic clip edges, and unsupported GIS setup instructions.
- Added application-handler regressions, four-edge synthetic coverage, early
  dependency checks, and topology-safe coordinate rounding with a serialized test.
- Regenerated and source-validated all five overlays from the existing ignored source:
  7m 49s, 1,353 classifications, zero mismatches, and about 5.4 MB of tracked output.
- Documented the OpenSeaMap assessment; the user approved a default-enabled visual
  seamark layer as a separate subsequent pass, without changing distance sources.
- Agent-tested the complete suite, cross-built Linux/Windows, and smoke-tested the
  embedded Linux release on an automatically chosen loopback port. Browser/Windows
  manual validation remains open.

### 2026-08-22 — Initial documentation pass

- Read the requested coding rulebook and supplied project brief in full.
- Inspected the project root and confirmed it was empty and not initialized as Git.
- Recorded known public GitHub repository details and a public-repository safety model.
- Drafted the project-specific docs, scope, workflow, data plan, validation plan, and
  safe `.gitignore` baseline without making application code changes.

### 2026-08-22 — Language and licensing decisions

- Established English as the exclusive language for UI, documentation, code, comments,
  notices, and project-maintained text.
- Generalized unnecessary Croatian place names and local terminology, including in the
  editable historical brief, to region-level English descriptions.
- Added GPL-3.0-or-later licensing for original project content while retaining the
  applicable ODbL terms for OSM inputs and generated OSM-derived data.

### 2026-08-22 — V1 implementation direction approved

- Cleared the planning gate for all non-optional v1 work.
- Selected the Go/Leaflet application and Python/GDAL preprocessing architecture.
- Approved viewport-only online OSM basemap use and a local precomputed overlay.
- Selected coastline-derived land for v1, with ambiguous additional rock features
  deferred as a separately auditable optional layer.
- Approved tracked reviewed generated data when practical, SemVer from `0.1.0`, and
  multiline commits for each coherent implementation pass.

### 2026-08-22 — Application shell 0.1.0

- Implemented the standard-library Go server with an embedded responsive Leaflet UI,
  runtime health/version endpoint, graceful shutdown, and optional browser launch.
- Added pan/zoom, overlay visibility and opacity controls, full-Adriatic and Dalmatia
  views, visible OSM attribution, data status, and the navigation disclaimer.
- Vendored checksum-verified Leaflet 1.9.4 assets and its BSD 2-Clause license.
- Added an explicitly empty placeholder GeoJSON rather than invented geometry.
- Added Go endpoint/header/static-asset tests, JavaScript syntax validation, project
  test/build helpers, and verified Linux/Windows amd64 cross-builds.
- Smoke-tested the built Linux server on a free loopback port and confirmed its HTML,
  health endpoint, security headers, embedded data, and clean shutdown.

### 2026-08-22 — Reproducible GIS pipeline 0.1.1

- Implemented Python/GDAL source archive discovery, safely margined land selection,
  geometry repair/dissolve, freshwater-hole filling, custom metric transformation,
  exact 11,112 m buffer, land subtraction, output clipping, topology-preserving
  simplification, WGS84 GeoJSON export, and detailed generation metadata.
- Added safe source download and generation helpers that keep the large raw archive
  and intermediates ignored and refuse to overwrite an existing source archive.
- Added synthetic GIS tests for the exact nautical-mile conversion, freshwater-hole
  suppression, marine-only buffering, clip bounds, output licensing, and projection
  distortion.
- Measured maximum projection error at representative Adriatic test segments as
  0.076324%, below the 0.5% validation gate.

### 2026-08-22 — Reviewed 6 NM overlay 0.1.2

- Downloaded the 925,340,242-byte OSM-derived coastline archive into the ignored raw
  data directory and verified its published timestamp and SHA-256 checksum.
- Generated the valid 1,052,107-byte WGS84 MultiPolygon overlay from 4,722 selected
  source features, covering 58,001.174 km² within the configured Adriatic bounds.
- Validated 252 source-to-output grid classifications with zero mismatches plus open
  sea, land, corridor, and small-islet retention samples.
- Visually reviewed a full-region rendering for island-dense areas, open-sea gaps,
  both coasts, regional extremes, and output-edge artefacts.
- Added full provenance/tool metadata, the embedded ODbL notice and data-method links,
  repeatable validation helpers, and the updated user-facing documentation.
- Cross-built the self-contained Linux amd64 and Windows amd64 executables and
  smoke-tested the Linux runtime and every embedded application/data resource.

### 2026-08-22 — Linux user acceptance and workflow hardening

- User-tested version 0.1.2 on Linux and accepted the visual geometry and 50 m
  simplification as suitable for informational use.
- User-tested the responsive layout through browser mobile-device emulation and found
  it reasonably usable.
- Confirmed the raw archive remains reusable inside ignored project storage and the
  compact generated overlay remains tracked with its provenance and license notice.
- Added stable run and smoke-test helpers plus project rules for package-based Python
  invocation, arbitrary/free ports, and standardized commands with diagnostic-only
  exceptions.

### 2026-08-22 — Distance, color, and inspection controls 0.2.0

- Generated and source-validated independent 1/3/6/12/20 NM overlays from the same
  reviewed coastline snapshot, totaling 5,354,919 tracked bytes.
- Added a distance selector with 6 NM as the default and lazy per-distance loading.
- Added synchronized native color-picker and validated six-digit hex controls.
- Added a point inspector that is disabled by default and classifies clicks into
  approximate precomputed bands only while explicitly enabled.
- Added reusable GeoJSON containment utilities and automated polygon, hole, boundary,
  real-data band, manifest, endpoint, build, and runtime smoke coverage.
- Documented the Croatian regulatory context without claiming the map can establish
  the legal limit applicable to a vessel, skipper, or voyage.

### 2026-08-22 — Generation progress and default color 0.2.1

- Recorded the user's successful Linux testing of all five zones, the overlay color
  control, and opt-in point inspection.
- Added flushed GIS phase messages so a long-running band visibly progresses through
  source loading, geometry construction/simplification, and output writing.
- Added one-blank-line band separation plus generation, validation, combined-band,
  and all-band elapsed times to the standard generation helper.
- Changed the default overlay color to `#0e0af5` and kept badge text readable across
  light and dark user-selected colors.
- User-ran and accepted the complete five-band generation workflow: 7m 22s total,
  readable progress output, and zero validation mismatches for every band.

## Deliberately not planned

- Separate rock/seamark extraction for distance calculations, because the accepted
  coastline polygons already provide the intended land definition. The subsequently
  approved 0.3.0 seamark display layer is not an additional distance source.
- Offline basemap packaging, because normal viewport-only OSM tile access meets the
  intended connected local use without a large tile archive. Internet access remains
  required for the OSM background map and the subsequently added OpenSeaMap seamarks.
- Multiple detail levels or vector tiles, because the compact GeoJSON overlays already
  perform adequately.
- Dynamic source updates or a database, because the Adriatic coastline is stable
  enough for the intended distance-band visualization and deliberate reproducible
  offline generation is sufficient.
- Exact on-click distance calculation, because membership in the five precomputed
  bands is accurate enough for the intended inspection workflow.
