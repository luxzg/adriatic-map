#!/usr/bin/env sh
set -eu

project_root=$(CDPATH='' cd -- "$(dirname -- "$0")/.." && pwd)
cd "$project_root"

python3 -m tools.check_gis
python3 -m unittest -v tools.test_build_coastal_buffer tools.test_generate_data
