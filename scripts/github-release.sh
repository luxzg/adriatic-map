#!/usr/bin/env sh
set -eu

usage() {
    echo 'Usage: ./scripts/github-release.sh check | publish | verify'
    echo 'Use check after building the committed source. Push main before publish.'
}

if [ "$#" -eq 0 ]; then
    usage
    exit 0
fi
if [ "$#" -ne 1 ]; then
    usage >&2
    exit 2
fi
case "$1" in
    check|publish|verify) action=$1 ;;
    *) usage >&2; exit 2 ;;
esac

fail() { printf '%s\n' "$*" >&2; exit 1; }
project_root=$(CDPATH='' cd -- "$(dirname -- "$0")/.." && pwd)
cd "$project_root"
repository=luxzg/adriatic-map
[ "$(git remote get-url --push origin)" = "git@github.com:$repository.git" ] ||
    fail 'Unexpected origin push URL.'
[ "$(git branch --show-current)" = main ] || fail 'Run this helper from main.'
state=$(git status --porcelain)
[ -z "$state" ] || fail 'Commit the reviewed source and build from a clean tree.'
revision=$(git rev-parse HEAD)
version=$(sed -n 's/^const version = "\([0-9][0-9]*\.[0-9][0-9]*\.[0-9][0-9]*\)"$/\1/p' cmd/adriatic-map/main.go)
[ -n "$version" ] || fail 'Could not resolve a stable version from application source.'
tag="v$version"

# shellcheck source=scripts/select-sdk.sh
. "$project_root/scripts/select-sdk.sh"
select_go_sdk
compiler=$(go env GOVERSION)

dist="$project_root/dist"
[ -d "$dist" ] && [ ! -L "$dist" ] || fail 'Expected an ordinary dist directory.'
check_binary() {
    file=$1 os=$2 arch=$3
    [ -f "$dist/$file" ] && [ ! -L "$dist/$file" ] || fail "Missing or aliased release asset: $file"
    metadata=$(go version -m "$dist/$file")
    printf '%s\n' "$metadata" | awk -v rev="$revision" -v os="$os" -v arch="$arch" -v sdk="$compiler" '
        NR == 1 && $NF == sdk { toolchain = 1 }
        $1 == "path" && $2 == "github.com/luxzg/adriatic-map/cmd/adriatic-map" { app = 1 }
        $1 == "build" && $2 == ("vcs.revision=" rev) { commit = 1 }
        $1 == "build" && $2 == "vcs.modified=false" { clean = 1 }
        $1 == "build" && $2 == ("GOOS=" os) { target_os = 1 }
        $1 == "build" && $2 == ("GOARCH=" arch) { target_arch = 1 }
        $1 == "build" && $2 == "CGO_ENABLED=0" { standalone = 1 }
        END { exit !(app && toolchain && commit && clean && target_os && target_arch && standalone) }
    ' || fail "Rebuild $file with $compiler from clean commit $revision for $os/$arch."
}
linux_x64=adriatic-map-linux-amd64
linux_arm64=adriatic-map-linux-arm64
windows_x64=adriatic-map-windows-amd64.exe
check_binary "$linux_x64" linux amd64
check_binary "$linux_arm64" linux arm64
check_binary "$windows_x64" windows amd64
[ -f "$dist/SHA256SUMS" ] && [ ! -L "$dist/SHA256SUMS" ] || fail 'Missing or aliased SHA256SUMS.'
checksums=$(cd "$dist" && sha256sum "$linux_x64" "$linux_arm64" "$windows_x64")
[ "$checksums" = "$(cat "$dist/SHA256SUMS")" ] || fail 'Release checksums differ from the build outputs.'
printf 'Verified %s release files from %s\n%s\n' "$tag" "$revision" "$checksums"
[ "$action" != check ] || exit 0

if [ "$action" = publish ]; then
    remote_main=$(gh api "repos/$repository/git/ref/heads/main" --jq .object.sha)
    [ "$remote_main" = "$revision" ] || fail 'Push the reviewed main commit before releasing.'
    notes=$(mktemp)
    trap 'rm -f -- "$notes"' EXIT
    trap 'exit 130' INT
    trap 'exit 143' TERM
    awk -v version="$version" '
        $0 ~ /^## / {
            if (entry) exit
            entry = ($2 == version)
            next
        }
        entry { print }
    ' CHANGELOG.md > "$notes"
    [ -s "$notes" ] || fail "No changelog entry for $version."
    cat >> "$notes" <<EOF

### Download and run

Choose the executable for Windows x64, Linux x64, or Linux ARM64. On Linux, grant
execute permission with \`chmod +x FILE\`. Run the executable to open the map in
your browser. The embedded coastal zones run locally. Background map and seamark
tiles use an internet connection.

Use SHA256SUMS to verify the downloads. The source archives below contain the
corresponding source, build scripts, license, and third-party notices for this tag.
EOF
    existing=$(gh api "repos/$repository/git/matching-refs/tags/$tag" --jq ".[].ref | select(. == \"refs/tags/$tag\")")
    if [ -z "$existing" ]; then
        # GitHub refuses an existing ref. Never force or move a release tag.
        gh api --method POST "repos/$repository/git/refs" -f "ref=refs/tags/$tag" -f "sha=$revision" --silent
    fi
    tagged=$(gh api "repos/$repository/git/ref/tags/$tag" --jq .object.sha)
    [ "$tagged" = "$revision" ] || fail "Tag $tag already points to a different commit."
    gh release create "$tag" "$dist/$linux_x64" "$dist/$linux_arm64" "$dist/$windows_x64" "$dist/SHA256SUMS" \
        --repo "$repository" --verify-tag --title "Adriatic Map $version" --notes-file "$notes"
fi

[ "$(gh api "repos/$repository/git/ref/tags/$tag" --jq .object.sha)" = "$revision" ] || fail 'Published tag does not match the artifacts.'
expected=$(cd "$dist" && sha256sum "$linux_x64" "$linux_arm64" "$windows_x64" SHA256SUMS | sed 's/^/sha256:/' | LC_ALL=C sort)
observed=$(gh api "repos/$repository/releases/tags/$tag" --jq '
    select(.draft == false and .prerelease == false) |
    .assets[] | "\(.digest)  \(.name)"
')
[ "$(printf '%s\n' "$observed" | LC_ALL=C sort)" = "$expected" ] || fail 'Published release asset names or digests differ.'
printf 'Verified published release: https://github.com/%s/releases/tag/%s\n' "$repository" "$tag"
