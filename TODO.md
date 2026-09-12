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
- Replace the separately running instance with 0.3.2 and verify `/healthz`; the
  user's 2026-09-12 confirmation that the previous build works remains recorded.
- Run and visually inspect the Windows binary before describing Windows runtime
  behavior as user-validated or publishing a tagged cross-platform release.

## Future coastline-polygon approach

Goal clarified by the user on 2026-09-12: improve the visual coastline, the generated
1/3/6/12/20 NM bands, and analysis such as the existing click-to-check tool. Assess
display and preprocessing together; this is not merely a cosmetic layer. The choice
of source, implementation, and any changed inspection semantics still needs review.
Do not infer a request for exact-distance calculations or a new map stack.

- Evaluate the separate OSM-derived ocean/coastline layer successfully used in
  route-viewer, as requested on 2026-09-12. Reference its same-day 0.27.0 marine
  integration and 0.28.0 Coastline implementation in `CHANGELOG.md`, plus
  `MARINE_LAYERS.md` and `src/map/marineLayers.ts` under
  `/home/luka/dev/route_viewer`. That project is strictly read-only: no edits,
  installs, builds, tests, service operations, or other writes there.

  - Actual source: OpenFreeMap TileJSON at `https://tiles.openfreemap.org/planet`,
    using the OpenMapTiles-compatible `water` vector layer filtered to
    `class=ocean`, not the ordinary OSM raster basemap. The reference decodes MVT
    with `@mapbox/vector-tile` and `pbf`; its documented native detail is zoom 14.
  - Preserve island/islet polygon holes and exclude lakes/rivers. Route-viewer
    draws teal/white coastline outlines through its `rv-coastline` raster
    protocol, suppressing artificial tile-bound closing edges and reusing a
    bounded in-memory geometry cache. OpenSeaMap seamarks remain a separate
    visual overlay above it, not a source for distance calculations.
  - Investigate how this can improve coastline display, source polygons for all
    five bands, and inspection/analysis. Compare with the current land-polygon
    pipeline before choosing: tiled ocean outlines are not inherently more
    detailed or authoritative. Check small-islet retention, zoom generalization,
    tile seams/holes, and complete geometry beyond every buffer/clipping edge.
  - Assess a simple Leaflet-compatible adaptation without automatically importing
    MapLibre, bathymetry, or route-viewer's wider stack. Retain the existing
    reviewed 1/3/6/12/20 NM overlays until any replacement passes GIS validation.
    Recheck source terms, ODbL/provider attribution, availability, and reproducible
    snapshot/checksum requirements before downloads or redistribution. Reference
    project code has no project-wide license recorded; do not copy it without
    resolving licensing. Discuss the approach before implementation; this is a
    reminder to revisit the earlier source decision, not approval to change it now.
