#!/usr/bin/env sh
set -eu

project_root=$(CDPATH='' cd -- "$(dirname -- "$0")/.." && pwd)
cd "$project_root"
[ "$#" -eq 0 ] || { echo "Usage: $0" >&2; exit 2; }
exec python3 -m tools.download_data
