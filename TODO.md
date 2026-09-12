# TODO

Only active work belongs here.

## Periodic maintenance

- Next tool/dependency/security review around 2026-10-12 during other project work;
  follow `docs/MAINTENANCE.md`, or check sooner for a relevant advisory.

## Release validation

- User-check the 0.2.2 band-switch/inspection corrections and regenerated southern
  boundary using the checklist in `PROJECT_SETUP.md`; automated tests do not replace
  rendered-browser review.
- User-check the 0.3.0 default-enabled Seamarks layer, toggle, attribution, mobile
  layout, and offline/error behavior using `PROJECT_SETUP.md`.
- Replace any separately running old instance with the Go 1.26.8-built 0.3.1
  executable and verify its `/healthz`; test-owned instances do not update it.
- Run and visually inspect the Windows binary before describing Windows runtime
  behavior as user-validated or publishing a tagged cross-platform release.
