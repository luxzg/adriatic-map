#!/usr/bin/env sh
set -eu

project_root=$(CDPATH='' cd -- "$(dirname -- "$0")/.." && pwd)
cd "$project_root"
# shellcheck source=scripts/select-sdk.sh
. "$project_root/scripts/select-sdk.sh"
select_go_sdk
select_node_sdk
GOCACHE="${GOCACHE:-$project_root/.gocache}"
GOMODCACHE="${GOMODCACHE:-$project_root/.gomodcache}"
export GOCACHE GOMODCACHE

scanner="${GOVULNCHECK:-}"
if [ -z "$scanner" ] && [ -x "${HOME:-}/sdk/govulncheck/bin/govulncheck" ]; then
    scanner="$HOME/sdk/govulncheck/bin/govulncheck"
fi
if [ -z "$scanner" ]; then
    scanner=$(command -v govulncheck || true)
fi
if [ -z "$scanner" ] && [ -x "$HOME/go/bin/govulncheck" ]; then
    scanner="$HOME/go/bin/govulncheck"
fi
if [ -z "$scanner" ]; then
    echo 'Install as your normal user: go install golang.org/x/vuln/cmd/govulncheck@latest' >&2
    exit 1
fi

mkdir -p .build/security
date -u '+Security checks: %Y-%m-%dT%H:%M:%SZ'
go version
node --version
npm --version
"$scanner" -version
result=0
run_scan() {
    label=$1
    shift
    printf '\n%s\n' "$label"
    if "$@" >".build/security/$label.txt" 2>&1; then
        cat ".build/security/$label.txt"
    else
        scan_status=$?
        cat ".build/security/$label.txt"
        printf '%s exited %s: findings or an incomplete scan; NOT a clean result.\n' "$label" "$scan_status" >&2
        result=1
    fi
}

# Symbol/call analysis distinguishes reachable findings from uncalled advisories.
# Scan all release targets, even when this helper runs on Linux.
run_scan go-linux env GOOS=linux GOARCH=amd64 CGO_ENABLED=0 "$scanner" -show verbose ./...
run_scan go-linux-arm64 env GOOS=linux GOARCH=arm64 CGO_ENABLED=0 "$scanner" -show verbose ./...
run_scan go-windows env GOOS=windows GOARCH=amd64 CGO_ENABLED=0 "$scanner" -show verbose ./...
run_scan npm npm audit --include=dev
if [ "$result" -eq 0 ]; then
    echo 'All scans completed successfully. Review uncalled advisories too; this is a dated check, not a safety guarantee.'
fi
exit "$result"
