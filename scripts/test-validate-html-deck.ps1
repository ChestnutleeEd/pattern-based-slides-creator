param(
  [string]$NodePath = "",
  [string]$NodeModulesPath = "",
  [string]$BrowserPath = ""
)

$ErrorActionPreference = "Stop"

$validator = Join-Path $PSScriptRoot "validate-html-deck.ps1"
$validFixture = Join-Path $PSScriptRoot "test-fixtures\valid-deck.html"
$invalidFixture = Join-Path $PSScriptRoot "test-fixtures\invalid-deck.html"
$validReport = Join-Path $PSScriptRoot "test-fixtures\valid-report.json"
$invalidReport = Join-Path $PSScriptRoot "test-fixtures\invalid-report.json"

$shared = @{
  NodePath = $NodePath
  NodeModulesPath = $NodeModulesPath
  BrowserPath = $BrowserPath
}

& $validator -HtmlPath $validFixture -ReportPath $validReport @shared
if ($LASTEXITCODE -ne 0) {
  throw "Expected valid fixture to pass."
}

$invalidFailed = $false
try {
  & $validator -HtmlPath $invalidFixture -ReportPath $invalidReport @shared
}
catch {
  $invalidFailed = $true
}

if (-not $invalidFailed) {
  throw "Expected invalid fixture to fail."
}

$invalidResult = Get-Content -LiteralPath $invalidReport -Raw -Encoding utf8 | ConvertFrom-Json
$requiredCodes = @(
  "content-chrome-collision",
  "text-clipped",
  "control-content-collision",
  "missing-default-animation",
  "export-animation-active"
)
$actualCodes = @($invalidResult.issues | ForEach-Object { $_.code } | Select-Object -Unique)
$missingCodes = @($requiredCodes | Where-Object { $_ -notin $actualCodes })
if ($missingCodes.Count -gt 0) {
  throw "Invalid fixture did not trigger expected checks: $($missingCodes -join ', ')"
}

$global:LASTEXITCODE = 0
Write-Host "Validator regression test passed."
