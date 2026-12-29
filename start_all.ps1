param(
    [switch]$NoBrowser
)

$ErrorActionPreference = "Stop"
$RepoRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$VenvPython = Join-Path $RepoRoot "backend\.venv\Scripts\python.exe"

if (-not (Test-Path $VenvPython)) {
    $GlobalPython = (Get-Command python -ErrorAction SilentlyContinue).Source
    if (-not $GlobalPython) {
        throw "Neither backend\.venv\Scripts\python.exe nor global python was found."
    }
    Write-Host "Using global python: $GlobalPython" -ForegroundColor Yellow
    $VenvPython = $GlobalPython
}

Write-Host "Starting VeriTM full stack..." -ForegroundColor Cyan

# 1. VeriTwin / VeriTM Backend (:8000)
Start-Process powershell -ArgumentList @(
    "-NoExit",
    "-Command",
    "Set-Location '$RepoRoot\veritwin\backend'; & '$VenvPython' -m uvicorn main:app --reload --port 8000"
)

# 2. VeriModern Live Backend (:8001)
Start-Process powershell -ArgumentList @(
    "-NoExit",
    "-Command",
    "Set-Location '$RepoRoot'; & '$VenvPython' -m uvicorn backend.main:app --reload --port 8001"
)

# 3. VeriTM Portal & VeriTwin Frontend (:5173)
$VeriTwinFrontend = Join-Path $RepoRoot "veritwin\frontend"
if (-not (Test-Path (Join-Path $VeriTwinFrontend "node_modules"))) {
    $SiblingFrontend = Join-Path (Split-Path -Parent $RepoRoot) "veritwin\frontend"
    if (Test-Path (Join-Path $SiblingFrontend "node_modules")) {
        $VeriTwinFrontend = $SiblingFrontend
    }
}
Start-Process powershell -ArgumentList @(
    "-NoExit",
    "-Command",
    "Set-Location '$VeriTwinFrontend'; npm run dev -- --port 5173"
)

# 4. VeriModern Studio v2 Frontend (:5174)
Start-Process powershell -ArgumentList @(
    "-NoExit",
    "-Command",
    "Set-Location '$RepoRoot\frontend'; npm run dev -- --port 5174"
)

if (-not $NoBrowser) {
    Start-Sleep -Seconds 3
    Start-Process "http://localhost:5173"
}

Write-Host "All 4 services launched:" -ForegroundColor Green
Write-Host "  VeriTM Portal / VeriTwin UI : http://localhost:5173"
Write-Host "  VeriModern Studio v2 UI     : http://localhost:5174"
Write-Host "  VeriTwin API                : http://localhost:8000/health"
Write-Host "  VeriModern API              : http://localhost:8001/api/health"
