#!/usr/bin/env sh

# Select an installed stable SDK at or above the declared minimum.
# Compare version components numerically, independent of directory sort order.
select_sdk_directory() {
    sdk_root=$1 sdk_prefix=$2 sdk_first=$3 sdk_second=$4 sdk_minimum=$5
    [ -n "$sdk_root" ] || return 0
    sdk_version=$(
        for sdk_candidate in "$sdk_root"/"$sdk_prefix"*; do
            [ -f "$sdk_candidate/bin/$sdk_first" ] &&
                [ -x "$sdk_candidate/bin/$sdk_first" ] &&
                [ -f "$sdk_candidate/bin/$sdk_second" ] &&
                [ -x "$sdk_candidate/bin/$sdk_second" ] || continue
            sdk_name=${sdk_candidate##*/}
            printf '%s\n' "${sdk_name#"$sdk_prefix"}"
        done | awk -F. -v minimum="$sdk_minimum" '
            BEGIN { split(minimum, min, ".") }
            /^[0-9]+\.[0-9]+\.[0-9]+$/ {
                if ($1+0 < min[1]+0 || ($1+0 == min[1]+0 && $2+0 < min[2]+0) ||
                    ($1+0 == min[1]+0 && $2+0 == min[2]+0 && $3+0 < min[3]+0)) next
                if (best == "" || $1+0 > major || ($1+0 == major && $2+0 > minor) ||
                    ($1+0 == major && $2+0 == minor && $3+0 > patch)) {
                    best = $0; major = $1+0; minor = $2+0; patch = $3+0
                }
            }
            END { if (best != "") print best }
        '
    )
    if [ -n "$sdk_version" ]; then
        printf '%s/%s%s\n' "$sdk_root" "$sdk_prefix" "$sdk_version"
    fi
}

select_go_sdk() {
    go_minimum=$(awk '$1 == "go" { print $2; exit }' go.mod)
    go_sdk=$(select_sdk_directory "${ADRIATIC_GO_SDK_ROOT:-${HOME:+$HOME/sdk}}" go go gofmt "$go_minimum")
    if [ -n "$go_sdk" ]; then
        unset GOROOT
        PATH="$go_sdk/bin:$PATH"
        export PATH
    fi
    export GOTOOLCHAIN=local
}

select_node_sdk() {
    node_sdk=$(select_sdk_directory "${ADRIATIC_NODE_SDK_ROOT:-${HOME:+$HOME/sdk}}" node-v node npm 22)
    if [ -n "$node_sdk" ]; then
        PATH="$node_sdk/bin:$PATH"
        export PATH
    fi
}
