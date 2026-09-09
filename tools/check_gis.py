"""Check GIS prerequisites before running tests or processing source data."""

from __future__ import annotations

import sys

MINIMUM_GDAL_VERSION = 3100000


def require_gis():
    try:
        from osgeo import gdal, ogr, osr
    except ImportError as error:
        raise RuntimeError(
            "Python GDAL bindings are required. See PROJECT_SETUP.md for GIS prerequisites."
        ) from error
    if int(gdal.VersionInfo("VERSION_NUM")) < MINIMUM_GDAL_VERSION:
        raise RuntimeError(
            "GDAL 3.10 or newer is required for GeodesicLength(); found "
            f"{gdal.VersionInfo('--version')}. See PROJECT_SETUP.md."
        )
    for method in ("GeodesicLength", "SetPrecision"):
        if not hasattr(ogr.Geometry, method):
            raise RuntimeError(f"GDAL Python bindings must provide Geometry.{method}().")
    if ogr.GetGEOSVersionMajor() == 0:
        raise RuntimeError("GDAL must include GEOS support for polygon processing.")
    return gdal, ogr, osr


def main() -> int:
    try:
        gdal, _, _ = require_gis()
    except RuntimeError as error:
        print(f"GIS prerequisite check failed: {error}", file=sys.stderr)
        return 1
    print(f"GIS prerequisites ready: {gdal.VersionInfo('--version')}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
