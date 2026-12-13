# Project instructions for AI agents

This repository is a public, small cross-platform Adriatic coastal-distance map.
Keep it simple, portable, reproducible, and clearly unsuitable for navigation.

Use English exclusively in the UI, documentation, source code, comments, notices,
metadata written by this project, and agent-maintained project text. Prefer broad
regional terms such as "the Adriatic", "the Croatian Adriatic coast", or "Dalmatia"
over lists of Croatian towns, islands, or other local names unless a precise named
location is technically necessary for a test or data record.

## Read first

Before changing code, data, documentation, build scripts, or workflow, read in full:

1. `AGENTS.md`
2. `README.md`
3. `PROJECT_OUTLINE.md`
4. `PROJECT_SETUP.md`
5. `docs/DATA.md`
6. `TODO.md`
7. the latest `CHANGELOG.md` entries
8. `LICENSE`
9. `THIRD_PARTY_NOTICES.md`
10. `INITIAL_PROMPT.md` for historical context only
11. `docs/MAINTENANCE.md` for tooling, security, browser, and release work
12. `FINISHED_TASKS.md`

The installed `codex-coding-rules` skill and its full `references/AGENT_RULES.md`
also apply, together with applicable sections of
`references/VALIDATION_AND_OPERATIONS.md`. The 2026-11-13 documentation audit read
all three installed files and confirmed revision **2026-11-08.2**, superseding the
2026-09-12.2 documentation baseline. Reread the installed skill when requested or
updated; the 2026-11-20 Go update used revision **2026-11-16.1**. See
`docs/MAINTENANCE.md` for shared Go and Node selection and the pinned browser tooling.
Current user instructions override these files, subject to system/developer rules.
Treat `INITIAL_PROMPT.md` and old changelog entries as history, not new authority.
Keep `INITIAL_PROMPT.md` unchanged. Its initial English/generalized-place-name edits
were explicitly authorized by the user; that historical exception is not ongoing
permission to rewrite it. Use `PROJECT_SETUP.md`'s continuation baseline and document
map to resume without this chat, and keep pending decisions in `TODO.md`.

## Task scope and permissions

- Determine the current mode before acting: execution, documentation-only, or
  answer-only. Skill invocation alone does not authorize implementation, installs,
  deployment, Git mutations, or a broader review. Honor explicit read restrictions.
- For documentation-only work, edit only authorized documentation, review its diff
  and consistency, and report that runtime validation was not performed. Do not
  invoke build/test/install/release helpers or bump the app version unless the user
  explicitly expands the task. Answer-only work does not authorize edits.
- Check the currently exposed tools, working directory, filesystem/network limits,
  and approval mechanism instead of carrying forward old capability assumptions.
  Use scoped approval requests when permitted; never route around a denied action
  through another interpreter, wrapper, tool, host, or directory.
- `/home/luka/dev/route_viewer` is a read-only reference when the user places it in
  scope. No edits, installs, builds, tests, service operations, Git mutations, or
  other writes there. Access does not authorize copying code or publishing private
  reference material. A documentation-only review does not authorize code inspection.
- Keep one coordinator responsible for integration and final review if bounded
  delegation is authorized and useful. Delegate only within the same task scope,
  with explicit ownership; do not parallelize conflicting edits or shared outputs.

## Approved implementation direction

The planning gate was cleared by the user on 2026-08-22. Use a tiny Go server with an
embedded Leaflet UI and reviewed generated data, plus a maintainer-only Python/GDAL
GIS tool. The supported precomputed choices are exactly `1/3/6/12/20 NM`, with 6 NM
as the default. Use normal viewport-only online OSM basemap and OpenSeaMap seamark
tiles, keep coastline-derived land authoritative, and keep raw downloads and
intermediates out of Git.

The overlay color is user-selectable, with `#0e0af5` as the default. Point inspection
must be an explicit toggle, off by default; it reports only the precomputed distance
band and selected-zone classification. It must not imply an exact surveyed distance or
legal determination. The distance choices correspond to the Croatian navigation-area
rules referenced during implementation, but vessel documents, qualifications, additional
restrictions, and official current sources remain authoritative.

Do not add a separate rock-distance source, offline basemap, multiple detail levels,
vector tiles, dynamic data updates, or a database unless the user explicitly reverses
the current decision. The accepted coastline overlay is adequate and the project must stay simple.
Do not reopen these as routine suggestions. The embedded application and overlays work
locally, but the OSM background and OpenSeaMap seamarks require internet access and
may show missing tiles when offline. Point inspection remains a precomputed-band
membership check; do not add exact on-click distance calculation.

The user clarified on 2026-09-12 that future coastline work should improve visual
coastline detail, all five generated distance bands, and analysis such as the existing
click-to-check tool. This resolves the display-versus-preprocessing question; source
selection and implementation still require assessment under `TODO.md`. It does not
authorize an exact-distance tool, new runtime map stack, or source replacement in
the 0.3.2 workflow pass. Preserve the other non-goals. Fixed English UI text and the small
approved set of controls/defaults are intentional; do not introduce localization,
a configuration framework, or another map stack solely to satisfy generic guidance.

## Public-repository and data safety

- The intended remote is public: `git@github.com:luxzg/adriatic-map.git`.
- Never inspect, print, stage, or publish credentials, private data, machine-local
  configuration, raw personal files, or unrelated files.
- Raw downloads and preprocessing intermediates belong under ignored `data/raw/`
  and `data/work/` paths.
- Only reviewed, redistributable, reasonably sized generated data belongs under
  `data/generated/` and in Git.
- Record each source URL, retrieval date, checksum, license, processing parameters,
  and output statistics as described in `docs/DATA.md`.
- Do not treat image, viewport, extract, country, or clipping boundaries as land.
- Do not treat submerged rocks, reefs, or freshwater shorelines as exposed marine
  land. If the current no-rock-layer decision is ever reversed, preserve any such
  inputs as a separate identifiable layer.

## Engineering workflow

- Prefer the smallest coherent implementation with minimal runtime dependencies.
- Use helper scripts in `scripts/` for repeated build, test, data generation, and
  release tasks once their real commands are known.
- Do not invent commands in docs. Add commands only with the corresponding files,
  then verify them locally.
- Every code or data-generation change must include appropriate automated tests,
  including GIS sanity checks documented in `PROJECT_OUTLINE.md`.
- For frontend changes, perform an actual browser smoke test when tooling permits.
- Update `CHANGELOG.md`, `TODO.md`, `FINISHED_TASKS.md`, and affected documentation
  in the same coherent change.
- Documentation-only changes do not bump the application version.
- Use SemVer beginning at `0.1.0`, with at least a patch bump for each coherent
  code/release pass.
- For execution changes, run the relevant documented format/test/build commands
  before reporting completion; identify failures, skips, and remaining manual work.
  For documentation-only changes, use document/diff review instead. Review
  `git status --short` and the full authorized diff in either editing mode.

Current application commands:

- Test and vet: `./scripts/test.sh`
- Test only the GIS pipeline: `./scripts/test-gis.sh`
- Check GIS prerequisites: `python3 -m tools.check_gis`
- Download the ignored land source: `./scripts/download-data.sh`
- Generate all reviewed overlays: `./scripts/generate-data.sh "<source timestamp>"`
- Finish an interrupted, already validated publication after reviewing its journal:
  `./scripts/generate-data.sh --resume-publication` (see `docs/DATA.md`)
- Validate one distance against the local raw source:
  `./scripts/validate-data.sh <1|3|6|12|20>`
- Build Linux x64, Linux ARM64, and Windows x64 release binaries: `./scripts/build-release.sh`
- Check clean-commit artifacts: `./scripts/github-release.sh check`
- Publish an authorized release from pushed main: `./scripts/github-release.sh publish`
- Verify release tag and published digests: `./scripts/github-release.sh verify`
- Run from source: `./scripts/run.sh`
- Run on a chosen loopback port: `./scripts/run.sh -listen 127.0.0.1:<port>`
- Run on an automatically selected free port: `./scripts/run.sh -listen 127.0.0.1:0`
- Build and smoke-test the embedded application: `./scripts/smoke-test.sh`
- Review upstream tool versions (online): `./scripts/tooling-report.sh`
- Scan Go targets and all npm dependencies (online): `./scripts/security-check.sh`
- Scan existing release binaries separately (online): `./scripts/security-check.sh binaries`
- Test real source-run/release browsers with synthetic tiles: `./scripts/test-browser.sh`
- Opt-in public-provider browser check: `./scripts/test-browser.sh --live`
- Reproduce development-only browser dependencies: `./scripts/browser-deps.sh install`
- Verify/download matching Chromium: `./scripts/browser-deps.sh chromium`

## Standard-command policy

- Prefer the project commands above so each safe recurring command can receive one
  narrowly scoped approval. Do not replace them with long shell one-liners, unusual
  command chains, manually assembled background processes, or arbitrary fixed ports.
- A saved approval is not unlimited authority: review a helper's targets and side
  effects after material changes before relying on an earlier approval. Do not add
  arbitrary-command passthrough or privileged installation to an approved helper.
- Issue routine approved commands as separate tool calls. In particular, do not join
  `git add`, `git status`, `git diff`, `git commit`, `git push`, tests, or builds with
  `&&`, `;`, pipelines, shell wrappers, or similar operators merely for convenience.
  Separate calls preserve the user's existing narrow approvals and make each action
  and result clear.
- Exceptions are allowed for diagnosis when a standard command fails or does not
  expose enough information. Explain the exception, keep it read-only or reversible
  where possible, and turn repeated diagnostic sequences into a checked-in helper.
- Run Python GIS packages from the repository root through their modules, for example
  `python3 -m tools.build_coastal_buffer`; do not invoke files such as
  `python3 tools/build_coastal_buffer.py` because package imports may then fail.
- The server's `127.0.0.1:8080` address is only a default. Never assume a particular
  test port is free; pass any valid loopback port through `-listen`, or use port `0`
  and read the selected port from the startup message. Keep the listener loopback-only.
  Revalidate local assets across upgrades without changing online tile caching.
- Keep generated caches under the ignored project-local cache directories established
  by the helpers. Do not construct one-off cache/environment commands unless debugging.
  The documented normal-user govulncheck installation and reusable Playwright Chromium
  user cache are intentional exceptions; do not relocate or reinstall them by default.
- Linux shell helpers select the newest compatible stable Go and Node SDKs under
  the shared SDK roots, with a `PATH` fallback. See `docs/MAINTENANCE.md`.
  The shared Playwright installation provides the library; this project needs the
  pinned `@playwright/test` runner and reuses the standard Chromium cache.
  Preserve existing module-based Python invocation until any replacement helper is
  implemented and verified. For new helpers, follow the current skill's safe bare
  entry-point and bounded-argument rules; routine commands remain separate calls.
- Keep long-running generation visibly active: preserve per-band phase messages,
  one-blank-line band separation, per-band generation/validation timing, and total
  elapsed time. Do not emit thousands of per-source-polygon progress lines.
- Standard tests require Python/GDAL 3.10+ and ShellCheck. Use supported Node.js
  22+ and local Playwright/Chromium for full validation. Never count skips as passes.
- Follow `docs/MAINTENANCE.md`: during other work, prompt the user if a tool/security
  review is about a month old. Do not schedule unattended upgrades or install system
  tools/OS libraries. Keep Go's minimum language version independent of compiler patches.
- Keep failed/offline vulnerability scans distinct from clean results and uncalled
  advisories distinct from reachable findings. Include npm development dependencies.
  Check the scanner path reported by the helper. After SDK updates, run binary
  mode before replacing old artifacts and again on release candidates. Binary
  symbol matches alone do not establish reachability.
- Browser tests must own isolated synthetic contexts and free-port server process
  groups. No user services/profiles or private state. Keep artifacts ignored and
  live tile checks explicitly opt-in. Do not weaken CSP for test convenience.
- Browser and smoke helpers build only into owned `.build/test-build.*` directories,
  clean them up, and never write `dist/`. Keep browser runs sequential because their
  screenshot/log paths are shared. Only explicit release builds write `dist/`; do not
  overwrite a user-deployed output tree for testing.
  After compiler updates rebuild all three binaries, verify build/runtime versions, and
  ask the user to replace any separate running instance; no managed deployment exists.
  Keep module minimum, compiler, built artifact, and running version distinct.
  Rebuilding to verify the finalized version does not itself require another bump.
- Clip output in WGS84 after metric simplification. Do not transform only rectangle
  corners and assume the projected straight edges preserve longitude/latitude bounds.
- Use topology-preserving coordinate precision before GeoJSON serialization, then
  validate the written geometry. Decimal formatting alone can create intersections.
- Preserve application-handler tests for failed/racing distance loads and stale
  inspection results; syntax checks and point-in-polygon unit tests do not cover them.
- Preserve the closed-ring/repeated-endpoint containment regression: a zero-length
  closing segment must not classify unrelated points as polygon-boundary points.
- Generation stages all five bands, catalog, notices, and metadata before publication.
  Preserve the ignored download record with its archive. Linux GIS writes require
  atomic no-replace renames. Keep the standalone validation helper read-only.
  Preserve `data/work/generation-pending` and completed prior datasets; never delete
  or restore them automatically. Follow the explicit recovery procedure in `docs/DATA.md`.
  Do not overlap generation/publication with builds, source-run, validators, or Git
  operations: two directory renames briefly leave `data/generated/` absent. Already
  built executables keep their embedded dataset and are unaffected.
- Browser/smoke helpers require Node.js 22+ on Linux; release builds still need only
  Go. Shared process cleanup must tolerate repeated signals and pending directory
  allocation, terminate only owned process groups, and verify their listeners close.

## OpenSeaMap assessment

The user approved a display-only OpenSeaMap seamark overlay on 2026-09-09, implemented
in 0.3.0 after the 0.2.2 corrections. It must be enabled on every page load with an
on/off toggle. This does not reverse the no-rock-extraction decision. Keep its pane
above the coastal zones and below inspection markers, with pointer events disabled.
The visual layer must remain separate from land-distance calculations and retain
its provider attribution, online requirement, and navigation disclaimer. Keep the CSP
limited to the actual tile host; do not allow remote scripts or broad HTTPS wildcards.

## Project observations

- The 0.3.2 workflow pass addresses all three accepted follow-ups without replacing
  the coastline source or changing inspection semantics. Browser coverage is now 48
  deterministic source/release cases; helper tests cover duplicate signals and
  allocation during shutdown. GIS recovery is tested on disposable synthetic data,
  including a complete real five-band generation and a killed publisher. Full raw
  regeneration was deliberately not performed; the accepted dataset remains intact.
- On 2026-09-12 the user reported that the new 0.3.1 build runs and works. This is
  general acceptance, not evidence that every fault scenario, `/healthz` version,
  physical mobile device, or native Windows runtime has been checked.
- The 0.3.1 maintenance pass uses Go 1.26.8 without changing `go.mod`'s 1.26 minimum.
  Playwright is local/pinned; its matching Chromium was already cached on the laptop.
  Real browser tests exposed hidden zoom controls and scale/disclaimer overlap;
  preserve the lower-left controls and reserved panel height on short screens.
- Version 0.3.1 passed 18 deterministic browser cases across source/release modes
  and three viewport sizes, plus three opt-in live-provider checks on Linux.
  Screenshots were reviewed; native Windows and physical-device testing remain manual.
- Leaflet's official CSS hash uses CRLF, while the tracked file uses LF. Normalize
  line endings for integrity comparison; do not treat that alone as content drift.
  Leaflet is vendored, so npm audit does not scan it. Review it separately.
- A `go run` launcher can exit before its app child; process-group cleanup and an
  actual health-endpoint closure check prevent leftover test servers. Leaflet zoom
  does not necessarily change the map-pane transform: assert tile zoom/pixels,
  and use the transform to verify panning, not zooming.
- The 0.3.0 seamark pass passed the full automated suite and Linux runtime smoke test;
  both platform binaries were rebuilt. Browser/mobile appearance was unverified at
  that time; the 0.3.1 browser checks above supersede that gap. Windows remains manual.
- The 0.2.2 correction pass regenerated all five overlays on 2026-09-09 in 7m 49s,
  with 1,353 source classifications and zero mismatches, using the same raw archive.
  New output statistics and tool versions are in `docs/DATA.md` and metadata.
  Manual browser validation of this pass remains separate from older user acceptance.
- The user visually accepted version 0.1.2 on Linux in a normal browser and in mobile
  device emulation. The 50 m topology-preserving simplification is acceptable for this
  informational map. The user later confirmed version 0.2.0 distance zones, color
  selection, and point inspection work on Linux. Windows runtime behavior remains
  untested by the user.
- The user completed and accepted the version 0.2.1 five-band generation workflow on
  Linux in 7m 22s. All bands validated with zero mismatches, progress/timing output was
  readable, and regeneration changed only audit timestamps—not overlay geometry.
- The reusable 925,340,242-byte source archive lives at
  `data/raw/land-polygons-split-4326.zip`, inside the project rather than a temporary
  directory. It is intentionally ignored and must not be staged. Its provenance,
  checksum, versions, and rolling-source limitation are documented in
  `data/raw/README.md`, `docs/DATA.md`, and generated metadata.
- The `data/generated/adriatic_*nm.geojson` files are not placeholders. They are the
  reviewed, tracked ODbL-derived runtime overlays. Keep their notice, catalog, and
  metadata beside them.

## Git workflow

After the planning gate is cleared, initialize `main`, add the supplied `origin`,
and verify it before the first push. Preserve unrelated user changes. When a commit
is requested, use `git add -A`, a concise multiline message, and push only after
the relevant checks pass. Never force-push or rewrite history unless explicitly
requested.

The existing per-pass commit/push workflow is subject to the current task's authority;
an explicit no-commit/no-push instruction overrides it. Do not infer standing push
permission from an isolated past push request. Before `git add -A`, verify every
candidate is intended, authorized, and safe for the public repository. If unrelated
changes prevent that, leave them intact and ask how to isolate the commit; do not
stage them or discard/unstage user work to satisfy the broad staging command.
