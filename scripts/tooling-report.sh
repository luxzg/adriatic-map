#!/usr/bin/env sh
set -eu
project_root=$(CDPATH='' cd -- "$(dirname -- "$0")/.." && pwd)
cd "$project_root"
# shellcheck source=scripts/select-sdk.sh
. "$project_root/scripts/select-sdk.sh"
select_go_sdk
select_node_sdk
date -u '+Tooling review: %Y-%m-%dT%H:%M:%SZ'
go version
go env GOROOT GOTOOLCHAIN
node --version
npm --version
shellcheck --version
python3 -m tools.check_gis
npm ls --depth=0
mkdir -p .build/tooling
curl -fsSL --connect-timeout 15 --max-time 60 'https://go.dev/dl/?mode=json' -o .build/tooling/go-releases.json
node scripts/tooling-report.mjs
