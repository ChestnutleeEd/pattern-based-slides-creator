param(
  [Parameter(Mandatory=$true)][string]$HtmlPath,
  [string]$ReportPath = "",
  [string]$ScreenshotsDir = "",
  [string]$NodePath = "",
  [string]$NodeModulesPath = "",
  [string]$BrowserPath = "",
  [string]$SlideSelector = ".slide",
  [string]$StageSelector = "[data-slide-stage], .slide-stage"
)

$ErrorActionPreference = "Stop"

$resolvedHtml = Resolve-Path -LiteralPath $HtmlPath
$scriptPath = Join-Path $PSScriptRoot "validate-html-deck.cjs"

if (-not $NodePath) {
  $nodeCommand = Get-Command node -ErrorAction SilentlyContinue
  if ($nodeCommand) {
    $NodePath = $nodeCommand.Source
  } else {
    $bundledNode = Join-Path $env:USERPROFILE ".cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe"
    if (Test-Path -LiteralPath $bundledNode) {
      $NodePath = $bundledNode
    }
  }
}

if (-not $NodePath -or -not (Test-Path -LiteralPath $NodePath)) {
  throw "Could not find Node.js. Pass -NodePath explicitly."
}

if (-not $NodeModulesPath) {
  $bundledModules = Join-Path $env:USERPROFILE ".cache\codex-runtimes\codex-primary-runtime\dependencies\node\node_modules"
  if (Test-Path -LiteralPath $bundledModules) {
    $NodeModulesPath = $bundledModules
  }
}

if (-not $NodeModulesPath -or -not (Test-Path -LiteralPath (Join-Path $NodeModulesPath "playwright"))) {
  throw "Could not find Playwright. Pass its node_modules directory with -NodeModulesPath."
}

if (-not $BrowserPath) {
  $candidates = @(
    "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe",
    "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
    "$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
    "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe"
  )
  $BrowserPath = $candidates | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
}

if (-not $BrowserPath -or -not (Test-Path -LiteralPath $BrowserPath)) {
  throw "Could not find Edge or Chrome. Pass -BrowserPath explicitly."
}

if (-not $ReportPath) {
  $htmlDirectory = Split-Path -Parent $resolvedHtml.Path
  $htmlName = [System.IO.Path]::GetFileNameWithoutExtension($resolvedHtml.Path)
  $ReportPath = Join-Path $htmlDirectory "$htmlName-layout-qa.json"
}

$reportParent = Split-Path -Parent $ReportPath
if ($reportParent) {
  New-Item -ItemType Directory -Force -Path $reportParent | Out-Null
}

$arguments = @(
  $scriptPath,
  "--html", $resolvedHtml.Path,
  "--report", ([System.IO.Path]::GetFullPath($ReportPath)),
  "--browser", $BrowserPath,
  "--slide-selector", $SlideSelector,
  "--stage-selector", $StageSelector
)

if ($ScreenshotsDir) {
  New-Item -ItemType Directory -Force -Path $ScreenshotsDir | Out-Null
  $arguments += @("--screenshots", ([System.IO.Path]::GetFullPath($ScreenshotsDir)))
}

$previousNodePath = $env:NODE_PATH
try {
  $env:NODE_PATH = [System.IO.Path]::GetFullPath($NodeModulesPath)
  & $NodePath $arguments
  if ($LASTEXITCODE -ne 0) {
    throw "HTML deck QA failed with exit code $LASTEXITCODE. See $ReportPath"
  }
}
finally {
  $env:NODE_PATH = $previousNodePath
}
