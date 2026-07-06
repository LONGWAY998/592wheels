param(
  [string]$Message = ""
)

$ErrorActionPreference = "Stop"

Set-Location -LiteralPath (Join-Path $PSScriptRoot "..")

npm run build

$changes = git status --short
if (-not $changes) {
  Write-Host "No file changes to push."
  exit 0
}

if (-not $Message) {
  $timestamp = Get-Date -Format "yyyy-MM-dd HH:mm"
  $Message = "Update site $timestamp"
}

git add .
git commit -m $Message
git push

