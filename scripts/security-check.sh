#!/usr/bin/env sh
set -eu

case "$#:${1:-}" in
    0:) mode=source ;;
    1:binaries) mode=binaries ;;
    *) echo 'Usage: ./scripts/security-check.sh [binaries]' >&2; exit 2 ;;
esac

project_root=$(CDPATH='' cd -- "$(dirname -- "$0")/.." && pwd)
cd "$project_root"
# shellcheck source=scripts/select-sdk.sh
. "$project_root/scripts/select-sdk.sh"
select_go_sdk
GOCACHE="${GOCACHE:-$project_root/.gocache}"
GOMODCACHE="${GOMODCACHE:-$project_root/.gomodcache}"
export GOCACHE GOMODCACHE

scanner="${GOVULNCHECK:-}"
if [ -z "$scanner" ]; then
    go_version=$(go env GOVERSION)
    candidate="${ADRIATIC_GO_SDK_ROOT:-$HOME/sdk}/go-tools/$go_version/govulncheck"
    if [ -f "$candidate" ] && [ -x "$candidate" ]; then
        scanner=$candidate
    fi
fi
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

if [ -L .build ] || [ -L .build/security ]; then
    echo 'Refusing a linked security report directory.' >&2
    exit 1
fi
mkdir -p .build/security
date -u '+Security checks: %Y-%m-%dT%H:%M:%SZ'
go version
printf 'Scanner executable: %s\n' "$scanner"
"$scanner" -version
result=0
run_scan() {
    label=$1
    shift
    printf '\n%s\n' "$label"
    report=$(mktemp ".build/security/.$label.XXXXXX")
    scan_status=0
    "$@" >"$report" 2>&1 || scan_status=$?
    cat "$report"
    mv -fT -- "$report" ".build/security/$label.txt"
    if [ "$scan_status" -ne 0 ]; then
        printf '%s exited %s: findings or an incomplete scan; NOT a clean result.\n' "$label" "$scan_status" >&2
        result=1
    fi
}

if [ "$mode" = binaries ]; then
    for file in adriatic-map-linux-amd64 adriatic-map-linux-arm64 adriatic-map-windows-amd64.exe; do
        if [ -L dist ] || [ -L "dist/$file" ] || [ ! -f "dist/$file" ]; then
            echo "Missing or linked binary: dist/$file. Scan incomplete." >&2
            result=1
            continue
        fi
        go version "dist/$file"
        run_scan "binary-$file" "$scanner" -mode=binary -show verbose "dist/$file"
    done
    exit "$result"
fi

select_node_sdk
node --version
npm --version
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
