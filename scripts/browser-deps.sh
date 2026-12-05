#!/usr/bin/env sh
set -eu

project_root=$(CDPATH='' cd -- "$(dirname -- "$0")/.." && pwd)
cd "$project_root"
# shellcheck source=scripts/select-sdk.sh
. "$project_root/scripts/select-sdk.sh"
select_node_sdk
export npm_config_cache="${npm_config_cache:-$project_root/.npm-cache}"

case "${1:-}" in
    install) [ "$#" -eq 1 ] || exit 2; exec npm ci --ignore-scripts ;;
    update)
        if [ "$#" -ne 2 ] || ! printf '%s\n' "$2" | awk '/^[0-9]+\.[0-9]+\.[0-9]+$/ { ok = 1 } END { exit !(NR == 1 && ok) }'; then
            echo 'Supply one exact stable Playwright version.' >&2
            exit 2
        fi
        exec npm install --ignore-scripts --save-dev --save-exact "@playwright/test@$2"
        ;;
    chromium)
        [ "$#" -eq 1 ] || exit 2
        export PLAYWRIGHT_SKIP_BROWSER_GC=1
        exec node node_modules/@playwright/test/cli.js install chromium
        ;;
    *) echo 'Usage: ./scripts/browser-deps.sh install | update VERSION | chromium'
       [ "$#" -eq 0 ] || exit 2 ;;
esac
