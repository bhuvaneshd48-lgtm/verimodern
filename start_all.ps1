param(
    [switch]$NoBrowser
)

$ErrorActionPreference = "Stop"
$RepoRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$VenvPython = Join-Path $RepoRoot "backend\.venv\Scripts\python.exe"

if (-not (Test-Path $VenvPython)) {
    throw "Python virtualenv not found at $VenvPython"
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
Start-Process powershell -ArgumentList @(
    "-NoExit",
    "-Command",
    "Set-Location '$RepoRoot\veritwin\frontend'; npm run dev -- --port 5173"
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
