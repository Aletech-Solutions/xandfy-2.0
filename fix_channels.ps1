# Standalone script to fix artist-channel mapping (Windows)
# Run this to immediately fix incorrect channel assignments

Write-Host "🔧 ============================================================================" -ForegroundColor Cyan
Write-Host "🔧 FIXING ARTIST-CHANNEL MAPPING" -ForegroundColor Cyan
Write-Host "🔧 ============================================================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "This script will fix the channel assignments to follow the rule:" -ForegroundColor Yellow
Write-Host "   ARTIST = CHANNEL (one-to-one mapping)" -ForegroundColor White
Write-Host ""
Write-Host "Each artist will have their own channel, and channels will only contain" -ForegroundColor White
Write-Host "tracks from that specific artist." -ForegroundColor White
Write-Host ""
Write-Host "Press Ctrl+C to cancel, or Enter to continue..." -ForegroundColor Yellow
Read-Host

Write-Host ""
Write-Host "Running migration inside Docker container..." -ForegroundColor Yellow
Write-Host ""

docker-compose exec backend python fix_artist_channel_mapping.py

Write-Host ""
Write-Host "✅ Done! Check the output above for results." -ForegroundColor Green
Write-Host ""
