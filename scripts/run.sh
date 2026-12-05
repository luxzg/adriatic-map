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

exec go run ./cmd/adriatic-map "$@"
