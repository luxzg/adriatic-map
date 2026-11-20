#!/usr/bin/env sh

# Sourced by project helpers after changing to the repository root.
go_series=$(awk '$1 == "go" { split($2, v, "."); print v[1] "." v[2]; exit }' go.mod)
go_sdk_root=${ADRIATIC_GO_SDK_ROOT:-${HOME:+$HOME/sdk}}
go_sdk=
go_patch=-1

if [ -n "$go_sdk_root" ]; then
    for candidate in "$go_sdk_root"/go"$go_series".*; do
        [ -x "$candidate/bin/go" ] && [ -x "$candidate/bin/gofmt" ] || continue
        patch=${candidate##*.}
        case "$patch" in
            ''|*[!0-9]*) continue ;;
        esac
        if [ "$patch" -gt "$go_patch" ]; then
            go_sdk=$candidate
            go_patch=$patch
        fi
    done
fi

if [ -n "$go_sdk" ]; then
    # Let the selected executable find its own standard library.
    unset GOROOT
    PATH="$go_sdk/bin:$PATH"
    export PATH
fi

# Build with the selected installation and fail if it is too old.
export GOTOOLCHAIN=local
