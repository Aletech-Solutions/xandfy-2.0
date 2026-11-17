# Migration script for Windows
Write-Host "🔄 Running database migration..." -ForegroundColor Cyan

# Run migration inside Docker container
docker compose exec backend python add_created_at_migration.py

if ($LASTEXITCODE -eq 0) {
    Write-Host "✅ Migration completed!" -ForegroundColor Green
    Write-Host "🔄 Restarting backend..." -ForegroundColor Cyan
    docker compose restart backend
    Write-Host "✅ Done!" -ForegroundColor Green
} else {
    Write-Host "❌ Migration failed!" -ForegroundColor Red
    exit 1
}
