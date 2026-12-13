# Tooling, security, and release validation

This is the project-specific adaptation of the user's 2026-09-12 maintenance
request. Extend it as the workflow changes; keep the application small. These
checks are not a promise of permanent security or navigation accuracy.

## Scope and evidence

The 2026-11-13 audit used skill revision 2026-11-08.2. The 2026-11-20 Go update
used revision 2026-11-16.1 and adopted shared Go SDK selection. Shared Playwright
remains a separate decision. This workflow applies to authorized execution work.
Check current tools and approval boundaries before acting; absence of a dedicated browser tool
does not by itself rule out the documented local Playwright workflow.

Keep one authoritative record per topic: `TODO.md` owns pending proposals and open
decisions, this file owns recurring validation and dated results, `docs/DATA.md`
owns provenance, and `PROJECT_SETUP.md` owns setup/manual use. Preserve historical
results with their dates; a documentation review is not a fresh security scan,
runtime check, or verification of installed versions.

For future helper changes, review exact input/output paths and side effects before
using saved approvals. Keep source archives and reviewed runtime data distinct from
disposable caches and test outputs. Own and clean up only test-created processes and
files, including on failure/interruption; never stop a user's service for convenience.
Browser/smoke helpers use unique `.build/test-build.*` directories, not `dist/`,
and verify owned listeners close before removing those builds. Keep browser runs
sequential because screenshot/log paths are shared. The shared lifecycle tests cover
spawn/command failures, startup timeout, early launcher exit, pending allocation,
repeated signals, and preservation of unrelated listeners and release artifacts.

When fixing behavior, add a regression that reproduces the issue before the fix and
passes afterward when practical. Validate observable state, rendered output, recovery,
and lifecycle behavior—not just element existence or helper exit status. Keep
deterministic fixtures separate from opt-in external services. Cross-compilation,
HTTP health, browser rendering, scanner results, and human acceptance each provide
different evidence; none substitutes for all the others.

## Monthly review policy

During other project work, if the last recorded review is about one month old,
prompt the user to review Go patches, Node/npm, Playwright/Chromium, vendored
Leaflet, and system GIS tools. The next review date is tracked in `TODO.md`.
Check sooner for relevant advisories or releases.
This is not a scheduled background task and does not authorize unattended upgrades,
deployment, or sensitive backups.

1. Read the repository rules, setup, outstanding validation, and Git changes.
2. Run `./scripts/tooling-report.sh` for official release metadata. Prefer the
   latest patch in a supported Go series. Ask the user to install system tools;
   never assume sudo or install missing OS libraries automatically. Do not raise
   `go.mod`'s minimum merely because the compiler changed.
3. Run `npm outdated --include=dev`; review compatibility, changelogs, licenses,
   and manifest/lockfile changes. Status 1 can mean outdated dependencies;
   network failures mean an incomplete check. Never blindly force audit fixes.
4. Run the validation gates below. Distinguish reachable vulnerabilities,
   uncalled advisories, and failed/offline/skipped checks. Record dated results.
5. Rebuild with the patched compiler, validate release binaries, and replace and
   restart any explicitly identified deployment. Installing Go does not patch
   an existing binary or process. Preserve data/configuration and obtain approval
   before making sensitive backups.
6. Update this log, changelog, TODO/finished tasks, and agent observations. Review
   the full diff and public-data safety before committing.

References: [Go releases](https://go.dev/dl/),
[Go support policy](https://go.dev/doc/devel/release),
[Node support schedule](https://nodejs.org/en/about/previous-releases),
[Leaflet stable downloads](https://leafletjs.com/download.html).

## Shared SDK selection

The shell helpers for run, test, release builds, tooling reports, and security
checks share `scripts/select-sdk.sh`. Helpers that use Node, including browser
and smoke tests, select it the same way. The selector chooses the newest complete
stable Go SDK at or above the minimum in `go.mod` and Node SDK at or above 22.
It recognizes `goX.Y.Z` and `node-vX.Y.Z` directories under `$HOME/sdk`.
On hosts with a different layout, set `ADRIATIC_GO_SDK_ROOT` or
`ADRIATIC_NODE_SDK_ROOT` to the absolute directory containing the SDKs.
When no matching SDK exists, the helpers use the executable on `PATH`.
Go runs with `GOTOOLCHAIN=local` to prevent automatic toolchain downloads.
The native Windows PowerShell helper uses Go on `PATH`; check that version
before building there. The Go module minimum remains 1.26.

Build output reports the Go toolchain and each binary's embedded build metadata.
The scanner helper honors an explicit `GOVULNCHECK` first. Otherwise it looks under
the selected SDK root (default `$HOME/sdk`) for `go-tools/<go env GOVERSION>/govulncheck`,
for example `go-tools/go1.27.5/govulncheck`. It prints the selected scanner path.
For a compiler update, rebuild all three targets and verify the running version
after any separately authorized deployment.

## Development-only browser dependencies

This project's tests use the `@playwright/test` runner. The shared Playwright
installation reviewed on 2026-12-05 provides the browser library without that
runner. Keep the runner pinned in this project's npm lockfile and reuse the
standard browser cache. Revisit this choice if the shared tool adds a compatible
test runner with reproducible version and audit coverage. To prepare a checkout:

```bash
./scripts/browser-deps.sh install
./scripts/browser-deps.sh chromium
```

To update the exact pin in both npm files, use
`./scripts/browser-deps.sh update VERSION` with a reviewed stable version.
The Node dependencies stay in the development checkout. Matching Chromium is
downloaded from Playwright's official distribution into its normal user cache,
or reused if already cached. The helper disables automatic deletion of older
browser revisions during installation.
Ask the user about missing native libraries; do not automatically run
`playwright install-deps`. [Browser setup](https://playwright.dev/docs/browsers).

## Vulnerability scanner setup

Install/update the scanner as the normal user when needed:

```bash
go install golang.org/x/vuln/cmd/govulncheck@latest
```

This downloads the scanner/build dependencies through Go's module services,
without adding a runtime dependency to this project's `go.mod`. The helper finds
the scanner as described above, then falls back to
`$HOME/sdk/govulncheck/bin/govulncheck`, PATH, or `$HOME/go/bin/govulncheck`;
`GOVULNCHECK` can specify
another executable for custom GOBIN/GOPATH setups. The underlying basic command
is `govulncheck ./...`. [Official tutorial](https://go.dev/doc/tutorial/govulncheck).

The reference project's Go installer was reviewed, not copied: this application
does not need a privileged installer or service manager. Use the user's existing
trusted compiler-installation workflow, verify `go version` and
`go env GOROOT GOTOOLCHAIN`, then rebuild.

## Recurring validation commands

Run separately; browser/smoke helpers build isolated test binaries, not `dist/`:

```bash
./scripts/test.sh
./scripts/test-browser.sh
./scripts/security-check.sh
./scripts/smoke-test.sh
```

- `test.sh`: deterministic POSIX syntax/ShellCheck, Go formatting/tests/vet, GIS
  tests and available raw-source validation, JavaScript geometry/handlers, lockfile
  consistency, Leaflet integrity, and synthetic security and release checks.
  Release tests use fake Git, Go and GitHub CLI programs. A separate path test
  runs the Windows builder with a fake compiler on Linux when the shared
  `$HOME/dev/powershell-tools/pwsh` exists and reports a skip otherwise. Missing raw
  data is an explicit skip, never an implicit download. Missing Node is also an
  explicit skip; it does not constitute full validation.
- The standard suite also runs synthetic generation-publication and test-helper
  lifecycle regressions. These use disposable data and free loopback ports, not
  production state. A sandbox that forbids loopback binding requires narrowly scoped
  permission for the documented helper; a denied run is not a pass.
- `test-browser.sh`: actual Go source-run and Linux release-binary tests, each
  with a fresh port `0`, verified health/version, and isolated Chromium contexts.
  The Linux helper owns process groups, including `go run` children, cleans up on
  success/failure/interruption, and checks the server stopped. It never attaches
  to a user's running service or browser profile.
- Browser fixtures replace OSM/seamark tiles and inject controlled failures;
  reviewed public embedded overlays remain real. All other external requests
  fail the deterministic suite. Desktop, Pixel 7 emulation, and 320×568 screens
  check clickable zoom/attribution, pan/zoom, actual Canvas2D pixels, color/opacity,
  all bands, opt-in inspection/clearing, failed-load recovery, default seamarks,
  and outage/retry behavior. Unexpected console errors, exceptions, or workers
  fail tests. Screenshots/logs remain in ignored `.build/browser/`; no private
  profiles, login state, traces, or videos are recorded.
- `security-check.sh`: `govulncheck -show verbose ./...` for Linux amd64, Linux
  arm64, and Windows amd64, plus `npm audit --include=dev`. All four scans are attempted
  even if one fails. Nonzero results fail the gate: distinguish findings from
  scan/network failure; neither is clean. Symbol/call-level reachability is
  distinct from uncalled module advisories, which still need review. Latest
  outputs are ignored under `.build/security/`; record dated conclusions below.
  Database contents and detection coverage change.
  [npm audit reference](https://docs.npmjs.com/cli/v10/commands/npm-audit/).
- `./scripts/security-check.sh binaries` checks the three existing release files
  under `dist/` before replacement or publication. It reads their embedded Go
  versions and scans each with `govulncheck -mode=binary` without executing or
  rebuilding the applications. Missing or symlinked inputs fail the check.
  Reports use separate `binary-*` names under ignored `.build/security/`.
  Both modes use GNU `mv -T` on Linux to replace reports. Check the current
  command output for incomplete scans. Binary symbol matches need manual review
  because [binary analysis lacks call stacks](https://pkg.go.dev/golang.org/x/vuln/cmd/govulncheck).
- `smoke-test.sh`: rebuilds all release targets and checks the Linux x64 runtime
  version/health, embedded assets, and exact served overlay bytes. The builder
  prints checksums and `go version -m` compiler/build evidence for all binaries.
  None of these commands regenerate geographic data.

Browser and smoke runners require Node.js 22+ on Linux and share internal lifecycle
utilities, including repeated-signal-safe cleanup. Temporary binaries are removed;
browser evidence stays ignored under `.build/browser/`. Use the separate
`./scripts/build-release.sh` command when you intend to refresh the distributable
Linux/Windows files under `dist/`; builds alone do not restart a user's process.

Public-provider availability is a separate explicit opt-in command:

```bash
./scripts/test-browser.sh --live
```

It checks normal startup-viewport OSM/OpenSeaMap tiles using the production
binary and isolated profiles, and saves screenshots. Provider failure is a
failed availability check, not a deterministic regression or a clean result.
Successful transparent seamark tiles do not prove that a particular symbol is
present; manually review actual harbour symbols, coverage, and the online warning.
No bulk downloads or prefetching are added.

## Deployment and manual checks

There is no managed service, database, persistent app configuration, frontend
bundler, worker pipeline, WebGL renderer, or CI/deployment workflow here. Do not
add them just to match a generic checklist. The Go executable embeds the same
frontend in source and release modes. The Linux process-group browser runner is
not a native Windows test.

The supported deployment is an origin root such as the printed
`http://127.0.0.1:PORT/`. Assets/data use root-relative URLs. An unconfigured
`/adriatic-map/` returns 404, covered by regression tests. Reverse-proxy subpath
hosting is **not supported**; adding it requires coordinated URL/proxy/tests.

To use the rebuilt Linux release, stop your old instance with Ctrl+C and run:

```bash
./dist/adriatic-map-linux-amd64 -version
./dist/adriatic-map-linux-amd64 -listen 127.0.0.1:0
```

Open the printed URL and its `/healthz`; verify `status: ok` and the expected
version (currently 0.3.5). Reload the tab to pick up the new embedded assets.
For Windows, copy the rebuilt `.exe`, stop the old instance, start the new one,
and follow the setup checklist. Only test-owned Linux instances are automatically
started/stopped. Rebuilding does not replace a separate user-owned process.
Native Linux ARM64 and Windows runtime acceptance remain manual. See
`PROJECT_SETUP.md` for the separate GitHub Release publication workflow.

For an authorized rollback, retain a previously reviewed executable before replacing
it, stop only the identified user-owned instance with the user's approval, and run
that executable using the normal version/health checks. Its embedded UI/data return
together; rebuilding the current checkout is not a rollback. There is no managed
rollback service or database migration. Do not reset Git history or restore generated
source files automatically; data-publication recovery is a separate procedure in
`DATA.md`. No rollback was exercised by the documentation audit.

Retain human screenshot/live-map review, native Windows startup/browser launch/
shutdown, and real mobile/touch checks. Emulation is not a physical-device test.
No private-state backup is needed for this stateless app; ask before backing up
private state if deployment changes later.

## Gaps not covered by dependency scanners

Vendored Leaflet is outside npm's graph: review upstream releases/advisories and
licenses separately. Deterministic tests verify its official 1.9.4 SHA-256 hashes;
CSS is normalized to upstream CRLF for comparison. Integrity is not a vulnerability
scan. Python/GDAL/PROJ/GEOS and Chromium/OS libraries also require upstream or
distribution security review; npm audit and govulncheck do not cover them.
Review CSP, provider attribution/terms, artifact privacy, and loopback exposure
when changing integrations. Do not weaken CSP to silence a failed browser test.

## Dated review log

### 2026-12-13 — Release 0.3.5 preparation

- Used Go 1.27.5, Node 26.14.0, npm 11.21.3 and the SDK-matched govulncheck
  v1.10.0. The official Go feed listed 1.27.5 and 1.26.12. Shared tool updates
  remain user-managed. Node 26.15.0, npm 12.2.3 and govulncheck 1.11.0 were
  available for separate review. Leaflet 1.9.4 matched the registry and
  integrity checks. Reproduced Playwright 1.66.0 with npm ci and installed
  Chromium 160.0.8195.19 (1259) while retaining other cached revisions.
- Source scans on all three targets reported no advisories with database
  timestamp 2026-12-11 21:51:05 UTC. The updated npm audit included dev
  dependencies and reported zero vulnerabilities. Check the final clean
  binaries separately before publication as specified in `PROJECT_SETUP.md`.
- Two standard test runs received SIGTERM at different stages. A monitored
  rerun completed in 110 seconds with no skips, including 35 GIS tests and
  1,353 classifications with zero mismatches. Rechecked the retained ZIP
  checksum. Download and interrupted publication tests used synthetic inputs.
- Screenshot review found a partial zoom-out overlap at 320×568. Adjusted
  spacing and checked the whole control against the notice. All 48 final
  deterministic browser cases passed. Linux x64 smoke verified 0.3.5 health
  and embedded overlays. Test servers stopped. Native Windows and ARM64
  execution, live providers and separately running instances remain unverified.

### 2026-12-13 — Source and existing 0.3.4 binaries

- Go 1.27.5 and its matching govulncheck v1.10.0 build, database updated
  2026-12-11 21:51:05 UTC. All three source targets reported no findings.
  Node 26.14.0 and npm 11.21.3 reported zero npm advisories including dev.
- All three local 0.3.4 binaries from `107fa61` contain Go 1.27.4. Each binary
  scan exited 3 with symbol matches for [GO-2026-7052](https://pkg.go.dev/vuln/GO-2026-7052)
  and [GO-2026-7038](https://pkg.go.dev/vuln/GO-2026-7038). The app serves embedded
  files and encodes health data. Review found no reverse proxy or Go decoding
  of client JSON. Four additional package-only results were GO-2026-7037,
  GO-2026-7039, GO-2026-7049 and GO-2026-7051. Rebuild and rescan with
  [Go 1.27.5](https://go.dev/doc/devel/release) or a later reviewed patch.
- Standard suite passed, including scanner selection and error handling, Leaflet
  integrity, and 1,353 source classifications with zero mismatches. No release
  rebuild, deployment, browser suite, or live tile checks during this review.

### 2026-12-05 — Release 0.3.4 toolchain and dependency review

- Validated shared Go 1.27.4, Node.js 26.14.0, npm 11.21.3, GDAL 3.13.3, and
  project Playwright 1.65.2 with Chromium 159.0.8154.6 (revision 1255). The
  application has no external Go modules. Leaflet stays on the upstream stable
  1.x release, 1.9.4, with checked-in integrity tests.
- Govulncheck 1.10.0, database timestamp 2026-12-04 21:12:45 UTC, reported no
  findings on Linux x64, Linux ARM64, and Windows x64. npm audit included
  development dependencies and reported zero vulnerabilities.
- Standard tests passed, including validation of all five overlays (1,353 grid
  classifications with no mismatches). All 48 deterministic browser cases passed
  across source and release modes. The Linux x64 smoke test verified version,
  health and embedded overlay bytes. Test servers stopped. Native Windows and
  Linux ARM64 runtime checks and live tile checks remain separate.

### 2026-11-20 — Go 1.26.11 / application 0.3.3

- Adopted shared Go SDK selection and verified `go1.26.11 linux/amd64` with the
  installed SDK and the standard helpers. The module minimum is still Go 1.26.
  See the [official patch release history](https://go.dev/doc/devel/release).
- The standard suite passed Go tests/vet, ShellCheck, 31 GIS tests, all 1,353
  source classifications across the five bands, and JavaScript tests. The build
  isolation fixture now includes the SDK selector and still exercises Go on PATH.
- The isolated smoke build reported Go 1.26.11 in both binary targets. The
  Linux executable reported 0.3.3 and passed version, health, and embedded
  resource checks. Native Windows execution and user-instance replacement
  remain manual.
- The initial desktop browser run timed out waiting for Leaflet's first tile
  node to change after zooming. The revised check requires a loaded tile at
  the next zoom level and waits for Leaflet's map-pane animation to finish.
  The rerun passed all 48 deterministic cases across source-run and release
  modes. Both test-owned servers stopped.
- This compiler refresh leaves the broader dependency and security review
  overdue. The last recorded scan remains 2026-09-12.

### 2026-11-13 — Documentation handover audit only

- Confirmed installed skill, full rulebook, and operations reference revision
  2026-11-08.2. Preserved the September test/scan records and flagged the shared-tool
  transition for a future decision instead of asserting that it had been performed.
- Last recorded security/upstream review remains 2026-09-12; the October review target
  has passed. No fresh tool-version, vulnerability, provider, or legal-source check.
- Reviewed documentation and its diff only. No source/configuration/raw-data
  inspection, dependency installation, runtime checks, build, test, deployment,
  regeneration, or host changes. Current raw-file presence, running version/health,
  and native Windows behavior remain unverified by this audit.

### 2026-09-12 — 0.3.2 workflow validation

- No dependency or system-tool installation/update. Release builds used Go 1.26.8;
  module minimum remains 1.26. Browser tests reused the installed local Playwright
  and Chromium. Upstream/version/security scans and live-provider checks were not
  rerun; their earlier same-day results below remain dated evidence, not new claims.
- `./scripts/test.sh` passed ShellCheck/POSIX syntax, Go formatting/tests/vet,
  source validation of all five unchanged overlays (1,353 classifications, zero
  mismatches), geometry checks, 13 handler cases, five tooling cases, and six helper
  lifecycle cases. Its GIS phase passed 30 cases; the subsequently added real tiny
  five-band integration fixture was included in a fresh `./scripts/test-gis.sh` run,
  which passed all 31 cases. No tests were skipped.
- The lifecycle tests cover build-output preservation/path refusal, command/spawn
  failure, early exit, readiness timeout, an orphaned server child, pending directory
  allocation, repeated SIGINT/SIGTERM, and preservation of an unrelated listener.
  Initial loopback tests were denied by the sandbox; rerunning with scoped approval
  passed. The denied run is not counted as successful validation.
- `./scripts/test-browser.sh` passed 48 cases across source/release modes and three
  viewport sizes, including new keyboard/focus, loading/error, stale response, and
  cancelled inspection checks. Reviewed representative desktop/short-mobile error
  and invalid-color screenshots. Runtime UI fixes were not needed.
- `./scripts/smoke-test.sh` passed against temporary 0.3.2 binaries, with exact served
  overlay byte checks and verified listener closure. `./scripts/build-release.sh`
  then rebuilt both `dist/` binaries with matching test-build checksums; the Linux
  executable's `-version` reports 0.3.2. All test-owned servers were stopped and their
  temporary build directories removed; browser artifacts remain ignored.
- No full raw-source regeneration or accepted data change. Generation safety was
  exercised with disposable synthetic archives, including actual five-band GIS
  processing and explicit resume after a test-owned publisher was killed. This is
  not a new coastline-accuracy assessment or a power-loss/storage-hardware test.
- User-owned instances were not restarted. Native Windows, physical touch devices,
  and the outstanding targeted manual checks remain in `TODO.md`/`PROJECT_SETUP.md`.

### 2026-09-12 — 0.3.1

The following results belong to the execution/maintenance pass. The later
2026-09-12.2 rulebook documentation alignment did not rerun or refresh them.

- Clean starting tree; no Go dependencies beyond stdlib, no `go.sum`, no previous
  npm manifest/lockfile, and no deployment workflow.
- Go 1.26.8 linux/amd64, `/usr/local/go`, GOTOOLCHAIN=auto; official metadata
  confirms supported latest patches 1.26.8 and 1.27.1. Retain 1.26.8 and module
  minimum 1.26.
- Node 22.23.2 is latest in its supported series; newer LTS 24.21.0 exists.
  npm 10.9.8 works with these dependencies; registry latest is 12.0.2, a separate
  major upgrade requiring compatibility review and user installation. No global
  or system tools were changed.
- ShellCheck 0.11.0; GDAL prerequisite check reports 3.13.3 with GEOS. Geographic
  outputs, source archive, and provenance remain unchanged.
- Local Playwright 1.63.0 added and reproduced with `npm ci`. Chromium
  153.0.8010.12/revision 1243 was already cached; installation verification
  completed without a browser download or OS-library installation.
- govulncheck 1.8.0, database updated 2026-09-10 14:48:42 UTC: both target scans
  completed with **no vulnerabilities found**, including no uncalled advisories
  reported. npm audit including dev dependencies: **zero findings**.
  `npm outdated --include=dev` completed with no outdated dependency reported.
- Vendored Leaflet remains upstream stable 1.9.4; JS/CSS integrity verified.
  Its [maintainer advisory page](https://github.com/Leaflet/Leaflet/security/advisories)
  showed no published advisories on this date; that is not an exhaustive security audit.
- Full standard suite passed: ShellCheck/format, 14 synthetic GIS tests, 1,353
  source classifications with zero mismatches, Go tests/vet, 11 UI-handler tests,
  geometry checks, and five tooling regressions. Linux release smoke passed.
- Deterministic browser suite: 18 passes across two modes and three viewport
  sizes. Separate live-provider suite: three passes. Desktop and small-mobile
  screenshots reviewed; provider availability is only a dated observation.
- Rendered tests exposed zoom controls hidden by the panel and scale/disclaimer
  overlap. Controls now occupy a lower-left area; panel height reserves space on
  short screens, with more clearance above mobile attribution.
- Both targets rebuilt using Go 1.26.8. Linux test deployments report 0.3.1 and
  healthy status; user-owned instances and native Windows were not restarted or
  deployed by the agent. Follow the manual replacement steps above.

For later entries record date, app version/revision, tool/scanner versions,
upstream evidence, database date, advisories/reachability, npm counts, tests/skips,
compiler, deployed version/health, and remaining manual work. Never publish
credentials, private state, or browser profiles in this log.
