# Xandfy Setup Verification Script for Windows
# This script verifies that all necessary files and directories are in place

$ErrorActionPreference = "Continue"

Write-Host ""
Write-Host "🔍 ============================================================================" -ForegroundColor Cyan
Write-Host "🔍 XANDFY SETUP VERIFICATION" -ForegroundColor Cyan
Write-Host "🔍 ============================================================================" -ForegroundColor Cyan
Write-Host ""

$allGood = $true

# Check for required scripts
Write-Host "📄 Checking for required scripts..." -ForegroundColor Yellow
$requiredScripts = @(
    "init_project.ps1",
    "build.ps1",
    "docker-compose.yml",
    "backend\init_app.py",
    "backend\entrypoint.sh"
)

foreach ($script in $requiredScripts) {
    if (Test-Path $script) {
        Write-Host "  ✓ $script" -ForegroundColor Green
    } else {
        Write-Host "  ✗ $script - MISSING!" -ForegroundColor Red
        $allGood = $false
    }
}

Write-Host ""
Write-Host "📁 Checking for documentation..." -ForegroundColor Yellow
$requiredDocs = @(
    "FIRST_RUN_GUIDE.md",
    "README.md",
    "docs\CHANGES_SUMMARY.md"
)

foreach ($doc in $requiredDocs) {
    if (Test-Path $doc) {
        Write-Host "  ✓ $doc" -ForegroundColor Green
    } else {
        Write-Host "  ✗ $doc - MISSING!" -ForegroundColor Red
        $allGood = $false
    }
}

Write-Host ""
Write-Host "🐳 Checking Docker availability..." -ForegroundColor Yellow
try {
    $dockerVersion = docker --version 2>$null
    if ($dockerVersion) {
        Write-Host "  ✓ Docker installed: $dockerVersion" -ForegroundColor Green
    } else {
        Write-Host "  ✗ Docker not found!" -ForegroundColor Red
        $allGood = $false
    }
} catch {
    Write-Host "  ✗ Docker not found!" -ForegroundColor Red
    $allGood = $false
}

try {
    $composeVersion = docker-compose --version 2>$null
    if ($composeVersion) {
        Write-Host "  ✓ Docker Compose installed: $composeVersion" -ForegroundColor Green
    } else {
        Write-Host "  ✗ Docker Compose not found!" -ForegroundColor Red
        $allGood = $false
    }
} catch {
    Write-Host "  ✗ Docker Compose not found!" -ForegroundColor Red
    $allGood = $false
}

Write-Host ""
Write-Host "📂 Checking directory structure..." -ForegroundColor Yellow
if (Test-Path ".\database") {
    Write-Host "  ✓ .\database exists" -ForegroundColor Green
} else {
    Write-Host "  ⚠ .\database doesn't exist (will be created by init_project.ps1)" -ForegroundColor Yellow
}

if (Test-Path ".\musics") {
    Write-Host "  ✓ .\musics exists" -ForegroundColor Green
} else {
    Write-Host "  ⚠ .\musics doesn't exist (will be created by init_project.ps1)" -ForegroundColor Yellow
}

Write-Host ""
if ($allGood) {
    Write-Host "✅ ==========================================================================" -ForegroundColor Green
    Write-Host "✅ VERIFICATION PASSED - READY TO BUILD" -ForegroundColor Green
    Write-Host "✅ ==========================================================================" -ForegroundColor Green
    Write-Host ""
    Write-Host "📋 Next steps:" -ForegroundColor Cyan
    Write-Host "   1. Run: .\init_project.ps1      (initialize directories)" -ForegroundColor White
    Write-Host "   2. Run: .\build.ps1 fast        (build containers)" -ForegroundColor White
    Write-Host "   3. Run: docker-compose up -d    (start application)" -ForegroundColor White
    Write-Host ""
    Write-Host "📖 For detailed instructions, see: FIRST_RUN_GUIDE.md" -ForegroundColor Cyan
} else {
    Write-Host "❌ ==========================================================================" -ForegroundColor Red
    Write-Host "❌ VERIFICATION FAILED - SOME REQUIREMENTS MISSING" -ForegroundColor Red
    Write-Host "❌ ==========================================================================" -ForegroundColor Red
    Write-Host ""
    Write-Host "Please install missing dependencies and try again." -ForegroundColor Yellow
}

Write-Host ""
