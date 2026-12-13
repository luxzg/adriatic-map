# Geographic data plan

## Preferred land source

Use the WGS84 land polygons published by
[osmdata.openstreetmap.de](https://osmdata.openstreetmap.de/data/land-polygons.html).
They are derived from OSM ways tagged `natural=coastline`, assembled into polygons,
and repaired where possible by the publisher. They represent continents and islands,
avoid artificial country extract edges, and are available under ODbL 1.0.

Use the unsimplified WGS84 source. Do not calculate distance in latitude/longitude or
Web Mercator. Select the complete relevant Adriatic geometry with a buffer beyond the
final marine area before any display clipping.

## Implemented processing steps

1. Download one explicit snapshot into ignored `data/raw/`; verify its checksum.
2. Record URL, retrieval timestamp, published source timestamp, checksum, format,
   and license in machine-readable metadata shipped beside the output.
3. Read all land polygons intersecting an Adriatic area of interest plus a margin
   wider than the maximum supported buffer/simplification tolerance.
4. Validate and repair geometry conservatively; fail with useful diagnostics if a
   repair would discard unexpected geometry.
5. Transform to the approved metric CRS and independently buffer by exactly 1,852,
   5,556, 11,112, 22,224, and 37,040 m (1/3/6/12/20 NM).
6. For each distance, dissolve overlaps and subtract the land geometry.
7. Simplify each marine result topology-preservingly in the metric CRS.
8. Transform to EPSG:4326, intersect with the geographic output rectangle, and apply
   topology-preserving coordinate precision before writing GeoJSON plus metadata.
   Reload and validate the serialized geometry, including small-islet retention.
9. Run automated geometry, projection-error, clip-edge, corridor, and cross-band
   sanity tests in an isolated staging directory. Publish the complete five-band
   set only after all generation and source validation succeeds, retaining the
   previous dataset. See the publication/recovery workflow below.

The implementation is `tools/build_coastal_buffer.py`, invoked through
`scripts/generate-data.sh`. The helper builds and validates all five distances; use
`scripts/validate-data.sh DISTANCE` to validate one supported distance. It uses only
Python's GDAL/OGR bindings. Current fixed parameters are:

- Output bounds: 11.4° E to 20.7° E and 39.0° N to 46.1° N.
- Source-selection margin: 1.0° outside every output edge.
- Metric CRS: custom WGS84 azimuthal equidistant projection centered at 43° N, 16° E.
- Buffers: exactly 1,852/5,556/11,112/22,224/37,040 m, each with 24 segments per
  quadrant.
- Topology-preserving simplification: 50 m after buffering/dissolving/land subtraction.
- Output clipping: EPSG:4326, after metric simplification and transformation to WGS84.
- GeoJSON output precision: 0.000001°, using OGR `SetPrecision` to retain validity.
- Area statistics: projected square kilometres, with long geographic clipping edges
  densified to at most 0.01° for measurement only.
- Measured maximum short-segment projection error at test samples: 0.076324%.

The source is spatially selected and intersected only at the larger source extent.
The resulting land is dissolved, and holes are explicitly filled before buffering so
freshwater interiors cannot become marine distance sources. The buffered result has
land subtracted and is clipped only to the smaller output bounds. Clipping in WGS84
preserves the actual longitude/latitude rectangle; projecting just its four corners
would replace curved projected edges with straight chords and exclude valid water.
The rectangle includes parts of adjacent seas as well as the Adriatic; there is no
separate sea-basin mask.

## Publication and recovery

`./scripts/generate-data.sh "SOURCE LAST-MODIFIED TIMESTAMP"` is the supported
whole-set regeneration command. The Linux maintainer runner
`tools/generate_data.py` uses Python's standard library plus the existing GDAL
tools; its process lock uses POSIX `fcntl`. This does not add any end-user runtime
dependency or change Linux/Windows application support. Do not run generation
concurrently with builds, source-run launches, validation, Git operations, or other
writers/readers of the generated directory. An already built executable embeds its
own dataset and is unaffected.

Before starting, the helper checks the exact source and destination paths, rejects
symlinks, hard-linked files, parent traversal, unexpected generated files, and
different filesystems for `data/work/` and `data/generated/`. It requires at least
64 MiB plus twice the current generated-set size in free staging space, then checks
the 64 MiB reserve before each band. This is a conservative preflight, not a quota
or guarantee against another process filling the disk. The source archive is read
only; its checksum is checked again before publication. Single-band CLI outputs
must be new distinct files, not existing accepted outputs or the source itself.
JSON writes use owned same-directory temporary files and publication after flush.
New files and directories use Linux `renameat2(RENAME_NOREPLACE)` through libc.
This keeps a newly published journal single-linked even after an abrupt stop.
Unsupported systems fail instead of overwriting destinations. The standalone
validation helper accepts only a distance and never updates metadata. During
generation the internal validator atomically updates staged metadata.
See the [download record](../data/raw/README.md) for retrieval evidence.

The helper holds an exclusive process lock at `data/work/generation.lock`, released
by the operating system even after process death. It generates under
`data/work/generation-pending/next/`, retaining the existing public file names and
the unchanged `NOTICE.md` and Go embedding declaration. The catalog is regenerated
from the fixed 1/3/6/12/20 NM choices. Each band passes source validation before its
metadata is updated. A final check ties all geometries, distances, source identities,
validation results, and catalog together. Only then are the files flushed and a
checksum journal, `generation-pending/ready.json`, published. Per-band phase output,
blank-line spacing, generation/validation timings, and total elapsed time remain;
timings now use Python's monotonic clock instead of shell wall-clock subtraction.

Publication renames the previous complete `data/generated/` directory to
`generation-pending/previous/`, then renames the validated `next/` directory into
`data/generated/`. It never replaces bands one at a time. On success, the pending
directory becomes `data/work/generation-complete-<unique-id>/`, preserving the old
complete set and journal. Nothing automatically deletes these retained sets or
restores old data; review and explicitly authorize any eventual removal or restore.
The app's generated-data paths, format, geometry algorithm, and source remain unchanged.

Two portable directory renames are **not one atomic exchange**. There is a brief
window with no `data/generated/`, and interruption in that window can leave it
absent. Builds and source-run launches must wait until publication/recovery finishes;
there must never be a mixed old/new band set. File/directory flushes improve crash
durability but cannot promise recovery from filesystem corruption or hardware loss.
Ctrl+C/SIGTERM preserve pending work; a long GDAL native call can delay Python's
signal handling until that call returns. SIGKILL cannot run cleanup, but the durable
transaction and released lock permit the same explicit recovery procedure.

If generation stops:

1. Ensure no generation process is still running. Do not start builds or edit/move
   generated files while resolving the transaction.
2. If `data/work/generation-pending/ready.json` exists, the complete new set passed
   validation. To explicitly finish publication, not restore a backup, run:

   ```bash
   ./scripts/generate-data.sh --resume-publication
   ```

   This rechecks the complete set's hashes and exact destinations. It handles an
   interruption before the first rename, between the renames, or after the new set
   is in place but before transaction archival. Any changed/missing file or unclear
   state fails closed for manual review; it does not guess which version to keep.
3. If `ready.json` does not exist, generation never reached validated publication;
   the accepted directory should remain untouched. Confirm that directory is intact
   and no `generation-pending/previous/` exists. Preserve the pending directory by
   explicitly moving it to a new, unused name under `data/work/` after inspection,
   then rerun the original generation command. There is no partial-band resume:
   all five bands are generated and validated again. An unexpected `previous/`
   directory or missing accepted directory requires manual review, not deletion.

`./scripts/test-gis.sh` exercises publication against tiny synthetic project roots:
complete-set success, failed generation/validation/writes, insufficient space,
source/destination changes, symlink/collision rejection, concurrent or unfinished
work, interrupted renames/flushes, and a test-owned publisher killed with SIGKILL
followed by explicit resume. These tests never regenerate or overwrite the reusable
raw archive or accepted overlays. The current safety pass has not rerun a full raw
source regeneration; the 0.2.2 dataset and its historical evidence below are unchanged.

## Current 0.2.2 output snapshot

Regenerated on 2026-09-09 from the unchanged 2026-08-22 source archive (925,340,242
bytes; SHA-256 `43587830123e64eec8d4b5ac9259fdeb335b27e951fd36c3cc44eaa318e63e01`).
Source and retrieval timestamps remain `2026-08-22T03:36:41Z` and
`2026-08-22T16:44:25Z`. Tools were Python 3.14.7, GDAL 3.13.3, and PROJ 9.8.1.
The source selection remains 4,722 features / 4,725 polygons.

All five serialized MultiPolygons passed source validation: 1,353 classifications
with zero mismatches, and two samples skipped near the distance tolerance. Each
band includes 19 additional edge samples beyond the historical grid. The southern
regression at 39.03 N, 19.9 E now belongs to the 20 NM overlay, consistent with its
approximately 28,184 m projected source distance. Full generation and validation
took 7m 49s on this system. Current overlays total **5,374,174 bytes**:

| Distance | Area (km²) | Bytes | SHA-256 |
| --- | ---: | ---: | --- |
| 1 NM | 14,104.318 | 1,164,516 | `ccaeb7c46666d23b7db2975cb34abfbceb515d6ada7a1728e67ca027f17cc486` |
| 3 NM | 34,244.784 | 1,087,343 | `d31ce485dc104f8b6e2ff2313038cb74b39bdc77e49deaa007657b92c7d4c2fb` |
| 6 NM | 58,289.032 | 1,055,464 | `9e1c674b86f852771357ee31ac091a6522652414638a7f021e9712202303ef54` |
| 12 NM | 99,715.575 | 1,038,499 | `23dd50c0c94c28102e8aa7197dec308833159dc50281c0383175714720e65c1f` |
| 20 NM | 145,679.373 | 1,028,352 | `2f4e90e37c8920869f160bb598204d1c72ab5ddecba5eaca5c50bc30626ebae0` |

These outputs correct geographic clipping and use topology-preserving precision.
The first attempted regeneration exposed a sub-metre rounding self-intersection;
the written-file validator rejected it. `SetPrecision` and a synthetic collapsing-gap
test now cover that failure before any invalid GeoJSON is written.

A geometric comparison against the committed 0.2.1 overlays in the Dalmatia-view
rectangle (14.0–18.9 E, 42.2–44.8 N) found all differences within the two outputs'
combined 100 m simplification tolerance plus 1 m for coordinate rounding. This
comparison does not establish surveyed accuracy or replace the pending visual review.

## Historical 0.2.0–0.2.1 baseline

The original overlays were generated and reviewed on 2026-08-22 with these recorded
inputs and results. Their output statistics below are historical; version 0.2.2
regenerates the same source with corrected clipping and precision handling.

- Source timestamp: `2026-08-22T03:36:41Z`; local retrieval timestamp:
  `2026-08-22T16:44:25Z`.
- Source archive: 925,340,242 bytes; SHA-256
  `43587830123e64eec8d4b5ac9259fdeb335b27e951fd36c3cc44eaa318e63e01`.
- Tools: Python 3.13.12, GDAL 3.12.3, and PROJ 9.8.1.
- Selected input: 4,722 features and 4,725 polygons after the safely margined spatial
  selection.
- Output: five valid WGS84 MultiPolygons totaling 5,354,919 bytes:

  | Distance | Area (km²) | Bytes | SHA-256 |
  | --- | ---: | ---: | --- |
  | 1 NM | 14,049.202 | 1,160,648 | `c62e4c08b5d66bd2cecb344991daae5cd6aaccf77fc7456bb7eacb498430dc49` |
  | 3 NM | 34,090.783 | 1,083,500 | `58b874a91695710c63a56ae944d1bbf45734a6935beb63d087d28e7ba788294c` |
  | 6 NM | 58,001.174 | 1,052,107 | `e9154b7d1f1f1fd23c5b54c9e88e39f35f8d5f78ad42bd309645a73afcb29c05` |
  | 12 NM | 99,073.399 | 1,034,570 | `23b8b2f76f09adce8ec70f1ec6f1c6537321305f55af094e750e5bf01048c14e` |
  | 20 NM | 143,908.576 | 1,024,094 | `bc7ef2332dfa6c0af966ffd1291b6d130cfed91e1bb9d6af0951265a32ebb443` |

- Automated source-to-output review: 1,258 regional grid classifications across the
  five outputs, two additional points skipped within the configured boundary
  tolerance, and zero mismatches. Each output also passed three marine samples, two
  land samples, one Dalmatian corridor sample, and retention of a coastal zone around
  a roughly 0.01 km² source islet.
- Earlier visual geometry review of the unchanged 6 NM output covered the northern
  and southern Adriatic, both coasts, island-dense zones, open-sea gaps, and output
  edges; no obvious clipping-edge or land-fill artefacts were found. The user later
  confirmed on Linux that all five selectable zones display and operate correctly.

The authoritative machine-readable records are `data/generated/metadata.json` for
6 NM and `data/generated/adriatic_DISTANCEnm.metadata.json` for the other distances.
`data/generated/overlays.json` is the runtime catalog. The generated overlays are
accompanied by `data/generated/NOTICE.md` and remain governed by ODbL 1.0.

The user repeated the complete five-band generation and validation workflow on Linux
on 2026-08-22. It completed in 7m 22s, every band again had zero grid mismatches, and
the GeoJSON outputs, areas, and checksums remained unchanged. The then-tracked metadata
audit timestamps record this later successful run.

The 925 MB archive remains locally reusable at the ignored project path
`data/raw/land-polygons-split-4326.zip`; it was not downloaded to or removed from a
temporary directory. `data/raw/README.md` keeps the directory and provenance visible
in a fresh clone. The publisher URL serves a rolling current snapshot, so later
downloads may not reproduce the exact 2026-08-22 checksum. A regeneration must record
the newly retrieved snapshot's timestamp, size, and checksum rather than reuse old
values.

Because coastline polygons are based on the marine high-water coastline rather than
freshwater lake shores, inland lakes should not become distance sources. Synthetic
tests verify this invariant and the marine-only buffer behavior.

## Rocks and other exposed features

Permanently exposed features correctly mapped as coastline islands/islets are already
part of the land-polygon source. Other OSM tags are semantically mixed: `natural=rock`
is often a point for attached exposed rock, while seamark rock tags can describe dry,
awash, or submerged hazards. Counting every such object as land would be incorrect.

The accepted coastline geometry already gives the intended result, so separate rock
or seamark extraction for distance calculations is deliberately not planned. The
0.3.0 visual seamark layer below does not change that decision. If extraction is ever
approved, it must use an explicit allow-list proving features are exposed above the relevant water
level, preserve source IDs/tags for audit, and never silently combine submerged or
ambiguous hazards into the land layer. Runtime Overpass queries remain out of scope.

## Basemap

V1 uses normal interactive requests to the OSM standard raster tile URL
for only the current viewport. It must show `© OpenStreetMap contributors` visibly,
send a normal browser Referer, honor browser caching, and provide no bulk download or
offline-prefetch feature. The tile URL should be replaceable without restructuring
the application.

## OpenSeaMap assessment

Assessed and approved on 2026-09-09, then implemented in version 0.3.0 after the
0.2.2 correction pass. Seamarks is enabled on every page load with an independent
on/off toggle. It is a display-only tile layer above the distance overlay and below
inspection markers. It shows mapped nautical symbols such as buoys,
beacons, and lights without changing the five precomputed distances or adding runtime
GIS processing. OpenSeaMap documents its standard composition as an OSM basemap plus
seamarks and a coordinate grid. [Project integration guide](https://wiki.openseamap.org/wiki/QGIS).

The documented HTTPS XYZ seamark endpoint is
`https://t1.openseamap.org/seamark/{z}/{x}/{y}.png`. The integration uses the existing
Leaflet renderer, a separate non-interactive pane, an English toggle, and a narrowly
extended image CSP. It requests current-viewport tiles after movement settles and
uses browser caching, without downloads or prefetching. Native tile requests stop at
zoom 18; Leaflet scales those tiles at the application's maximum zoom 19.
A representative HTTPS tile request returned HTTP 200 with `image/png` on 2026-09-09;
this is not a service-availability guarantee. A detailed seamark-service quota/SLA was
not identified in the reviewed project documentation.

OpenSeaMap uses the OSM database, so its basic coastline is not an independent,
surveyed replacement for this project's OSM-derived land polygons. Seamark symbols
are not exposed-land geometry and must not enter distance calculations. The project
also lists separate bathymetry/depth-contour services; these are seabed information,
not shoreline distance sources, and their Adriatic coverage and individual terms
have not been assessed here. [OpenSeaMap FAQ](https://openseamap.org/index.php?L=1&id=faq),
[upstream layer dependencies](https://github.com/OpenSeaMap/online_chart/blob/master/dependencies.md).

The FAQ identifies OSM/OpenSeaMap database content as ODbL and chart tiles as
CC BY-SA 2.0. Any integration must retain the relevant OSM/OpenSeaMap attribution
and tile-license link, separately from the application's GPL license. The layer
requires internet access; tile failures show a warning without disabling local
distance controls. Toggle Seamarks off/on to retry after connectivity returns.
OpenSeaMap explicitly says it cannot replace official nautical charts; our existing
informational-use disclaimer must remain. [Licensing FAQ](https://openseamap.org/index.php?L=1&id=faq),
[official-chart warning](https://www.openseamap.org/index.php?L=1&id=imprint).

## Licensing and publication

OpenStreetMap data is © OpenStreetMap contributors under ODbL 1.0. The generated
overlay is expected to remain an OSM-derived database/data product and must be
published with the required attribution, ODbL notice, and source/processing offer.
The application code license is separate and is GPL-3.0-or-later.

The committed generated data was reviewed for metadata, attribution, license notice,
size, feature count, geometry validity, bounding box, and absence of raw/private data.

## Accuracy and limitations

The exact CRS definition, library versions, buffer distance and parameters,
simplification tolerance, timestamps, coordinate precision, source checksum, output
statistics, and measured validation results are recorded in metadata. The maximum
measured local scale error is 0.076324%; simplification may move the displayed
boundary by up to its 50 m configured tolerance in ordinary cases. The result also
inherits OSM coastline completeness and temporal limitations and is clipped to the
documented regional display bounds.

The overlay is an informational visualization. It is not certified and must not be
used for navigation, route planning, legal-distance determinations, or as a substitute
for official nautical data.

Point inspection performs containment checks against the five simplified precomputed
overlays. It reports only a band such as “more than 3 NM and within 6 NM”; it does not
calculate an exact distance. A point outside all overlays is ambiguous: it may be more
than 20 NM from mapped land, on land, or outside the configured region.

The preset values correspond to navigation-area distances in Article 37 of Croatia's
applicable boat and yacht regulation, as listed by the
[Croatian Ministry](https://mmpi.gov.hr/more-86/upisnik-brodova-republike-hrvatske/upute-za-upis/pravni-izvori-24663/upis-plovila/25288)
and published in the
[Official Gazette](https://narodne-novine.nn.hr/clanci/sluzbeni/2020_01_13_223.html).
The application does not determine which band applies to any vessel or person; users
must consult current official documents and requirements.
