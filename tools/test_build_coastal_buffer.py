from __future__ import annotations

import json
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from osgeo import gdal, ogr

from tools import build_coastal_buffer as coastal
from tools import validate_generated_overlay as overlay_validation
from tools import check_gis


def polygon_with_hole() -> ogr.Geometry:
    geometry = ogr.CreateGeometryFromWkt(
        "POLYGON (("
        "15 43, 16 43, 16 44, 15 44, 15 43"
        "),("
        "15.4 43.4, 15.4 43.6, 15.6 43.6, 15.6 43.4, 15.4 43.4"
        "))"
    )
    geometry.AssignSpatialReference(coastal.spatial_reference_epsg(4326))
    return geometry


class CoastalBufferTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        gdal.UseExceptions()

    def test_supported_nautical_miles_convert_to_exact_metres(self) -> None:
        expected = {1: 1852, 3: 5556, 6: 11112, 12: 22224, 20: 37040}
        for nautical_miles, metres in expected.items():
            with self.subTest(nautical_miles=nautical_miles):
                self.assertEqual(
                    nautical_miles * coastal.NAUTICAL_MILE_METRES,
                    metres,
                )
        self.assertEqual(coastal.DEFAULT_BUFFER_METRES, expected[6])

    def test_inner_rings_are_filled_before_buffering(self) -> None:
        filled = coastal.without_inner_rings(polygon_with_hole())
        former_hole = ogr.CreateGeometryFromWkt("POINT (15.5 43.5)")
        self.assertTrue(filled.Contains(former_hole))

    def test_metric_buffer_is_marine_only_and_clipped(self) -> None:
        land = ogr.CreateGeometryFromWkt(
            "POLYGON ((15 43, 15.1 43, 15.1 43.1, 15 43.1, 15 43))"
        )
        land.AssignSpatialReference(coastal.spatial_reference_epsg(4326))
        zone, area = coastal.build_coastal_zone(
            land,
            buffer_metres=11112.0,
            simplify_metres=0,
            output_bounds=(14.5, 42.5, 15.5, 43.5),
        )
        self.assertGreater(area, 100)
        self.assertFalse(zone.Contains(ogr.CreateGeometryFromWkt("POINT (15.05 43.05)")))
        self.assertTrue(zone.Contains(ogr.CreateGeometryFromWkt("POINT (14.98 43.05)")))
        self.assertFalse(zone.Contains(ogr.CreateGeometryFromWkt("POINT (14.7 43.05)")))
        west, south, east, north = coastal.geometry_bounds(zone)
        self.assertGreaterEqual(west, 14.5)
        self.assertGreaterEqual(south, 42.5)
        self.assertLessEqual(east, 15.5)
        self.assertLessEqual(north, 43.5)

    def test_projection_distortion_is_below_half_percent(self) -> None:
        self.assertLess(coastal.relative_projection_error_percent(), 0.5)

    def test_clip_preserves_water_just_inside_each_geographic_edge(self) -> None:
        wgs84 = coastal.spatial_reference_epsg(4326)
        for longitude, latitude in (
            (16.0, 39.01), (16.0, 46.09), (11.41, 43.0), (20.69, 43.0),
        ):
            with self.subTest(longitude=longitude, latitude=latitude):
                land = coastal.rectangle_geometry(
                    (longitude + 0.02, latitude - 0.01,
                     longitude + 0.03, latitude + 0.01), wgs84,
                )
                zone, _ = coastal.build_coastal_zone(land, 11112, 50)
                self.assertTrue(zone.Contains(overlay_validation.point(longitude, latitude)))
                coastal.validate_output(zone)

    def test_gis_prerequisites_reject_old_bindings(self) -> None:
        with patch.object(gdal, "VersionInfo", return_value="3080400"):
            with self.assertRaisesRegex(RuntimeError, "GDAL 3.10 or newer"):
                check_gis.require_gis()

    def test_gis_prerequisites_accept_installed_bindings(self) -> None:
        self.assertIs(check_gis.require_gis()[0], gdal)

    def test_gis_prerequisites_report_missing_bindings(self) -> None:
        with patch.dict("sys.modules", {"osgeo": None}):
            with self.assertRaisesRegex(RuntimeError, "Python GDAL bindings are required"):
                check_gis.require_gis()

    def test_gis_prerequisites_require_geos(self) -> None:
        with patch.object(ogr, "GetGEOSVersionMajor", return_value=0):
            with self.assertRaisesRegex(RuntimeError, "GEOS support"):
                check_gis.require_gis()

    def test_expected_marine_coverage_respects_buffer_and_tolerance(self) -> None:
        self.assertTrue(
            overlay_validation.expected_marine_coverage(1000, 1852, 100)
        )
        self.assertFalse(
            overlay_validation.expected_marine_coverage(3000, 1852, 100)
        )
        self.assertIsNone(
            overlay_validation.expected_marine_coverage(1900, 1852, 100)
        )

    def test_geojson_writer_emits_licensed_feature_collection(self) -> None:
        geometry = ogr.CreateGeometryFromWkt(
            "POLYGON ((15 43, 15.1 43, 15.1 43.1, 15 43.1, 15 43))"
        )
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory) / "overlay.geojson"
            coastal.write_geojson(output, geometry, 6, 11112)
            document = json.loads(output.read_text(encoding="utf-8"))
        self.assertEqual(document["type"], "FeatureCollection")
        self.assertEqual(len(document["features"]), 1)
        properties = document["features"][0]["properties"]
        self.assertEqual(document["name"], "adriatic_6nm")
        self.assertEqual(properties["distance_m"], 11112)
        self.assertEqual(properties["license"], "ODbL-1.0")

    def test_geojson_name_follows_the_buffer_distance(self) -> None:
        geometry = ogr.CreateGeometryFromWkt(
            "POLYGON ((15 43, 15.1 43, 15.1 43.1, 15 43.1, 15 43))"
        )
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory) / "overlay.geojson"
            coastal.write_geojson(output, geometry, 12, 22224)
            document = json.loads(output.read_text(encoding="utf-8"))
        self.assertEqual(document["name"], "adriatic_12nm")
        self.assertEqual(document["features"][0]["properties"]["distance_nm"], 12)

    def test_geojson_rounding_preserves_validity_near_a_collapsing_gap(self) -> None:
        geometry = ogr.CreateGeometryFromWkt(
            "POLYGON ((15 43, 16 43, 16 44, 15 44, 15 43),"
            "(15.1 43.0000004, 15.1 43.5, 15.9 43.5, 15.9 43.0000004, 15.1 43.0000004))"
        )
        self.assertTrue(geometry.IsValid())
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory) / "overlay.geojson"
            coastal.write_geojson(output, geometry, 1, 1852)
            document = json.loads(output.read_text(encoding="utf-8"))
        serialized = ogr.CreateGeometryFromJson(
            json.dumps(document["features"][0]["geometry"])
        )
        self.assertTrue(serialized.IsValid())
        self.assertAlmostEqual(serialized.Area(), geometry.Area(), places=6)

    def test_metadata_records_source_provenance_and_tool_versions(self) -> None:
        statistics = coastal.BuildStatistics(
            source_features=2,
            source_polygons=3,
            output_area_square_kilometres=4.5,
            output_bounds=(11.4, 39.0, 20.7, 46.1),
            projection_max_relative_error_percent=0.1,
        )
        with tempfile.TemporaryDirectory() as directory:
            source = Path(directory) / "source.zip"
            metadata_path = Path(directory) / "metadata.json"
            source.write_bytes(b"source data")
            source.with_suffix(".zip.download.json").write_text(json.dumps({
                "sha256": coastal.sha256_file(source), "bytes": source.stat().st_size,
                "retrieved_at": "2023-11-14T22:13:20+00:00",
            }))
            os.utime(source, (1_800_000_000, 1_800_000_000))
            coastal.write_metadata(
                metadata_path,
                source,
                "https://example.invalid/source.zip",
                "2026-08-22T03:36:41Z",
                6,
                11112,
                50,
                statistics,
            )
            metadata = json.loads(metadata_path.read_text(encoding="utf-8"))
            expected_sha256 = coastal.sha256_file(source)

        self.assertEqual(metadata["source_archive_bytes"], 11)
        self.assertEqual(metadata["source_retrieved_at"], "2023-11-14T22:13:20+00:00")
        self.assertEqual(metadata["source_date"], "2026-08-22T03:36:41Z")
        self.assertEqual(metadata["source_sha256"], expected_sha256)
        self.assertEqual(metadata["output_clip_crs"], "EPSG:4326")
        self.assertEqual(metadata["output_clip_bounds"], list(coastal.OUTPUT_BOUNDS))
        self.assertEqual(metadata["coordinate_precision_degrees"], 0.000001)
        self.assertIn("topology preservation", metadata["coordinate_precision_method"])
        self.assertRegex(metadata["tool_versions"]["python"], r"^\d+\.\d+\.\d+")
        self.assertIn("GDAL", metadata["tool_versions"]["gdal"])
        self.assertRegex(metadata["tool_versions"]["proj"], r"^\d+\.\d+\.\d+$")


if __name__ == "__main__":
    unittest.main()
