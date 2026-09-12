#!/usr/bin/env sh
set -eu

if [ "$#" -ne 1 ]; then
    echo "usage: $0 SOURCE_DATE_OR_LAST_MODIFIED | --resume-publication" >&2
    exit 2
fi

project_root=$(CDPATH='' cd -- "$(dirname -- "$0")/.." && pwd)
cd "$project_root"
python3 -m tools.check_gis
exec python3 -m tools.generate_data "$@"
