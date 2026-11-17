#!/usr/bin/env pwsh
# Migration script to add channel_type field to channels

Write-Host "=== Xandfy Channel Type Migration ===" -ForegroundColor Cyan
Write-Host ""

# Set environment variable for database path
$env:DATABASE_PATH = "./data/xandfy.db"

# Check if database exists
if (-not (Test-Path $env:DATABASE_PATH)) {
    Write-Host "✗ Database not found at $env:DATABASE_PATH" -ForegroundColor Red
    Write-Host "Please make sure the application has been initialized." -ForegroundColor Yellow
    exit 1
}

Write-Host "Database found: $env:DATABASE_PATH" -ForegroundColor Green
Write-Host ""

# Run the migration script
Write-Host "Running migration..." -ForegroundColor Cyan
python backend/add_channel_type_migration.py

if ($LASTEXITCODE -eq 0) {
    Write-Host ""
    Write-Host "✓ Migration completed successfully!" -ForegroundColor Green
    Write-Host ""
    Write-Host "You can now:" -ForegroundColor Cyan
    Write-Host "  1. Restart the backend server" -ForegroundColor White
    Write-Host "  2. Channels will be separated by type (music/video)" -ForegroundColor White
    Write-Host "  3. Homepage will show statistics" -ForegroundColor White
} else {
    Write-Host ""
    Write-Host "✗ Migration failed. Please check the error messages above." -ForegroundColor Red
    exit 1
}
