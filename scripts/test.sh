#!/usr/bin/env sh
set -eu

project_root=$(CDPATH='' cd -- "$(dirname -- "$0")/.." && pwd)
GOCACHE="${GOCACHE:-$project_root/.gocache}"
GOMODCACHE="${GOMODCACHE:-$project_root/.gomodcache}"
export GOCACHE
export GOMODCACHE
cd "$project_root"
# shellcheck source=scripts/select-sdk.sh
. "$project_root/scripts/select-sdk.sh"
select_go_sdk
select_node_sdk
go version

for script in scripts/*.sh; do
    sh -n "$script"
done
shellcheck scripts/*.sh
if [ -n "$(gofmt -l cmd internal web/assets.go data/generated/assets.go)" ]; then
    echo 'Go formatting differs; run gofmt on the changed Go files.' >&2
    exit 1
fi
python3 -m tools.check_gis
python3 -m py_compile tools/check_gis.py tools/build_coastal_buffer.py tools/test_build_coastal_buffer.py tools/validate_generated_overlay.py tools/safe_files.py tools/download_data.py tools/generate_data.py tools/test_generate_data.py
python3 -m unittest -v tools.test_build_coastal_buffer tools.test_generate_data
if [ -f data/raw/land-polygons-split-4326.zip ]; then
    for distance_nm in 1 3 6 12 20; do
        ./scripts/validate-data.sh "$distance_nm"
    done
else
    echo "raw coastline archive not present; skipping source-vs-output validation"
fi
go test -count=1 ./...
go vet ./...
if command -v node >/dev/null 2>&1; then
    node --version
    node --check web/app.js
    node --check web/map-tools.js
    node web/map-tools.test.js
    node web/app.test.js
    node tests/tooling.test.mjs
    node tests/release.test.mjs
    node tests/test-processes.test.mjs
else
    echo "Node.js not present; skipping JavaScript tests (required for full validation)"
fi
git diff --check
