#!/usr/bin/env sh
set -eu

project_root=$(CDPATH='' cd -- "$(dirname -- "$0")/.." && pwd)
GOCACHE="${GOCACHE:-$project_root/.gocache}"
GOMODCACHE="${GOMODCACHE:-$project_root/.gomodcache}"
export GOCACHE
export GOMODCACHE
cd "$project_root"
# shellcheck source=scripts/select-go.sh
. "$project_root/scripts/select-go.sh"

output_directory="$project_root/dist"
if [ "$#" -ne 0 ]; then
    if [ "$#" -ne 2 ] || [ "$1" != '--test-output' ]; then
        echo 'Usage: ./scripts/build-release.sh [--test-output EXISTING_TEST_DIRECTORY]' >&2
        exit 2
    fi
    output_directory=$2
    case "$output_directory" in
        "$project_root"/.build/test-build.*) ;;
        *) echo 'Test output must be an owned .build/test-build.* directory.' >&2; exit 2 ;;
    esac
    if [ ! -d "$output_directory" ] || [ -L "$output_directory" ] ||
       [ "$(CDPATH='' cd -P -- "$output_directory" && pwd)" != "$output_directory" ] ||
       [ "$(dirname -- "$output_directory")" != "$project_root/.build" ]; then
        echo 'Test output must be an existing direct, non-symlink .build directory.' >&2
        exit 2
    fi
    for filename in adriatic-map-linux-amd64 adriatic-map-windows-amd64.exe; do
        if [ -e "$output_directory/$filename" ] || [ -L "$output_directory/$filename" ]; then
            echo 'Test build outputs must not already exist.' >&2
            exit 2
        fi
    done
fi
mkdir -p "$output_directory"
go version
CGO_ENABLED=0 GOOS=linux GOARCH=amd64 go build -trimpath -o "$output_directory/adriatic-map-linux-amd64" ./cmd/adriatic-map
CGO_ENABLED=0 GOOS=windows GOARCH=amd64 go build -trimpath -o "$output_directory/adriatic-map-windows-amd64.exe" ./cmd/adriatic-map

sha256sum "$output_directory/adriatic-map-linux-amd64" "$output_directory/adriatic-map-windows-amd64.exe"
go version -m "$output_directory/adriatic-map-linux-amd64" "$output_directory/adriatic-map-windows-amd64.exe"
