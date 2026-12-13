$ErrorActionPreference = "Stop"

function Assert-BuildDestination([string]$Parent, [string]$Name, [bool]$Directory) {
    # Enumerate so dangling links are visible too.
    $item = Get-ChildItem -LiteralPath $Parent -Force | Where-Object { $_.Name -eq $Name }
    if ($item -and (($item.Attributes -band [IO.FileAttributes]::ReparsePoint) -or
            ($item.PSIsContainer -ne $Directory) -or $item.LinkType)) {
        throw "Refusing linked or unexpected build path: $Name"
    }
}
$root = Split-Path -Parent $PSScriptRoot
$dist = Join-Path $root "dist"
$file = "adriatic-map-windows-amd64.exe"
$output = Join-Path $dist $file
$saved = @{}
Push-Location -LiteralPath $root
try {
    Assert-BuildDestination $root "dist" $true
    [IO.Directory]::CreateDirectory($dist) | Out-Null
    Assert-BuildDestination $dist $file $false
    $settings = @{ GOOS = "windows"; GOARCH = "amd64"; CGO_ENABLED = "0"; GOTOOLCHAIN = "local" }
    if (-not $env:GOCACHE) { $settings.GOCACHE = Join-Path $root ".gocache" }
    if (-not $env:GOMODCACHE) { $settings.GOMODCACHE = Join-Path $root ".gomodcache" }
    foreach ($name in $settings.Keys) {
        $saved[$name] = [Environment]::GetEnvironmentVariable($name)
        [Environment]::SetEnvironmentVariable($name, $settings[$name])
    }
    go build -trimpath -o $output ./cmd/adriatic-map
    if ($LASTEXITCODE -ne 0) {
        throw "Go build failed with exit code $LASTEXITCODE"
    }
    Get-FileHash -Algorithm SHA256 -LiteralPath $output
} finally {
    foreach ($name in $saved.Keys) {
        [Environment]::SetEnvironmentVariable($name, $saved[$name])
    }
    Pop-Location
}
