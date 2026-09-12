# Tooling, security, and release validation

This is the project-specific adaptation of the user's 2026-09-12 maintenance
request. Extend it as the workflow changes; keep the application small. These
checks are not a promise of permanent security or navigation accuracy.

## Monthly review policy

During other project work, if the last recorded review is about one month old,
prompt the user to review Go patches, Node/npm, Playwright/Chromium, vendored
Leaflet, and system GIS tools. Next review target: **2026-10-12**. Check sooner
for relevant advisories or releases. This is not a scheduled background task
and does not authorize unattended upgrades, deployment, or sensitive backups.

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

## Development-only installation

End users need only the executable and internet access for tiles. Maintainers
need a supported Go compiler (module minimum 1.26), Python with GDAL 3.10+/GEOS,
ShellCheck, and supported Node.js 22+ with npm. From the repository root:

```bash
npm ci
npx playwright install chromium
```

The initial addition used `npm install --save-dev --save-exact @playwright/test`.
Playwright is pinned in `package.json` and `package-lock.json`; update both together.
These dependencies are not embedded in the Go executable. Matching Chromium is
downloaded separately from Playwright's official distribution into its normal
user cache, or reused if already cached. It does not replace the user's browser.
Ask the user about missing native libraries; do not automatically run
`playwright install-deps`. [Browser setup](https://playwright.dev/docs/browsers).

Install/update the scanner as the normal user when needed:

```bash
go install golang.org/x/vuln/cmd/govulncheck@latest
```

This downloads the scanner/build dependencies through Go's module services,
without adding a runtime dependency to this project's `go.mod`. The helper finds
the scanner on PATH or at `$HOME/go/bin/govulncheck`; `GOVULNCHECK` can specify
another executable for custom GOBIN/GOPATH setups. The underlying basic command
is `govulncheck ./...`. [Official tutorial](https://go.dev/doc/tutorial/govulncheck).

The reference project's Go installer was reviewed, not copied: this application
does not need a privileged installer or service manager. Use the user's existing
trusted compiler-installation workflow, verify `go version` and
`go env GOROOT GOTOOLCHAIN`, then rebuild.

## Recurring validation commands

Run separately and sequentially; browser and smoke helpers both rebuild `dist/`:

```bash
./scripts/test.sh
./scripts/test-browser.sh
./scripts/security-check.sh
./scripts/smoke-test.sh
```

- `test.sh`: deterministic POSIX syntax/ShellCheck, Go formatting/tests/vet, GIS
  tests and available raw-source validation, JavaScript geometry/handlers, lockfile
  consistency, Leaflet integrity, and synthetic security-gate failures. Missing raw
  data is an explicit skip, never an implicit download. Missing Node is also an
  explicit skip; it does not constitute full validation.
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
- `security-check.sh`: `govulncheck -show verbose ./...` for Linux amd64 and
  Windows amd64, plus `npm audit --include=dev`. All three scans are attempted
  even if one fails. Nonzero results fail the gate: distinguish findings from
  scan/network failure; neither is clean. Symbol/call-level reachability is
  distinct from uncalled module advisories, which still need review. Latest
  outputs are ignored under `.build/security/`; record dated conclusions below.
  Database contents and detection coverage change.
  [npm audit reference](https://docs.npmjs.com/cli/v10/commands/npm-audit/).
- `smoke-test.sh`: rebuilds both release targets and checks the Linux runtime
  version/health, embedded assets, and exact served overlay bytes. The builder
  prints checksums and `go version -m` compiler/build evidence for both binaries.
  None of these commands regenerate geographic data.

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
version (0.3.1 in this pass). A new port avoids previous immutable vendor caches.
For Windows, copy the rebuilt `.exe`, stop the old instance, start the new one,
and follow the setup checklist. Only test-owned Linux instances are automatically
started/stopped. Rebuilding does not replace a separate user-owned process.
GitHub Release publication remains a separate explicit action.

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

### 2026-09-12 — 0.3.1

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
