# Xandfy Project Initialization Script for Windows
# This script creates all necessary folders and prepares the environment
# for the first build and run

$ErrorActionPreference = "Stop"

Write-Host "🚀 ============================================================================" -ForegroundColor Cyan
Write-Host "🚀 XANDFY PROJECT INITIALIZATION" -ForegroundColor Cyan
Write-Host "🚀 ============================================================================" -ForegroundColor Cyan
Write-Host ""

# Create host directories that will be mounted as volumes
Write-Host "📁 Creating host directories..." -ForegroundColor Yellow
Write-Host ""

# Database directory
if (-not (Test-Path ".\database")) {
    New-Item -ItemType Directory -Path ".\database" | Out-Null
    Write-Host "✓ Created .\database" -ForegroundColor Green
} else {
    Write-Host "⊙ .\database already exists" -ForegroundColor Gray
}

# Music files directory with subdirectories
if (-not (Test-Path ".\musics")) {
    New-Item -ItemType Directory -Path ".\musics" | Out-Null
    Write-Host "✓ Created .\musics" -ForegroundColor Green
} else {
    Write-Host "⊙ .\musics already exists" -ForegroundColor Gray
}

# Create subdirectories for organization
$musicSubDirs = @("audio", "video", "thumbnails", "covers", "temp")
foreach ($subDir in $musicSubDirs) {
    $path = ".\musics\$subDir"
    if (-not (Test-Path $path)) {
        New-Item -ItemType Directory -Path $path | Out-Null
        Write-Host "✓ Created .\musics\$subDir" -ForegroundColor Green
    } else {
        Write-Host "⊙ .\musics\$subDir already exists" -ForegroundColor Gray
    }
}

Write-Host ""
Write-Host "📄 Creating .env file if not exists..." -ForegroundColor Yellow

if (-not (Test-Path ".\backend\.env")) {
    $envContent = @"
SECRET_KEY=dev-secret-key-change-in-production
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=43200
DATABASE_URL=sqlite:////app/data/xandfy.db
MUSIC_STORAGE_PATH=/app/music_files
"@
    Set-Content -Path ".\backend\.env" -Value $envContent
    Write-Host "✓ Created .\backend\.env" -ForegroundColor Green
} else {
    Write-Host "⊙ .\backend\.env already exists" -ForegroundColor Gray
}

Write-Host ""
Write-Host "🔍 Verifying directory structure..." -ForegroundColor Yellow
Write-Host ""

# Verify all directories exist
$dirs = @(
    ".\database",
    ".\musics",
    ".\musics\audio",
    ".\musics\video",
    ".\musics\thumbnails",
    ".\musics\covers",
    ".\musics\temp"
)

$allExist = $true

foreach ($dir in $dirs) {
    if (Test-Path $dir) {
        Write-Host "✓ $dir" -ForegroundColor Green
    } else {
        Write-Host "✗ $dir - MISSING!" -ForegroundColor Red
        $allExist = $false
    }
}

Write-Host ""
if ($allExist) {
    Write-Host "✅ ==========================================================================" -ForegroundColor Green
    Write-Host "✅ PROJECT INITIALIZATION COMPLETED SUCCESSFULLY" -ForegroundColor Green
    Write-Host "✅ ==========================================================================" -ForegroundColor Green
    Write-Host ""
    Write-Host "📋 Next steps:" -ForegroundColor Cyan
    Write-Host "   1. Run: .\build.sh fast       (to build Docker containers)" -ForegroundColor White
    Write-Host "   2. Run: docker-compose up -d  (to start the application)" -ForegroundColor White
    Write-Host ""
    Write-Host "🎵 Xandfy will be available at:" -ForegroundColor Cyan
    Write-Host "   Frontend: http://localhost:8548" -ForegroundColor White
    Write-Host "   Backend:  http://localhost:8547" -ForegroundColor White
    Write-Host ""
} else {
    Write-Host "❌ ==========================================================================" -ForegroundColor Red
    Write-Host "❌ INITIALIZATION FAILED - SOME DIRECTORIES ARE MISSING" -ForegroundColor Red
    Write-Host "❌ ==========================================================================" -ForegroundColor Red
    exit 1
}
