#!/bin/bash
set -e

echo "⬆️  Updating yt-dlp to the latest version..."
# YouTube frequently changes its player/signature scheme, which breaks
# yt-dlp until a new release ships. The version baked into the image at
# build time can go stale between deploys, so we self-update on every
# container start rather than relying on a rebuild. Never fail startup
# because of this - fall back to whatever version is already installed.
pip install --no-cache-dir -U yt-dlp || echo "⚠️  yt-dlp self-update failed, continuing with existing version"
yt-dlp --version || true

# Spotify changes its API now and then too; same idea for spotDL (own venv).
/opt/spotdl/bin/pip install --no-cache-dir -q -U spotdl || echo "⚠️  spotDL self-update failed, continuing with existing version"
spotdl --version || true

echo ""
echo "🔧 Initializing Xandfy application..."
python init_app.py

if [ $? -ne 0 ]; then
    echo "❌ Initialization failed!"
    exit 1
fi

echo ""
echo "🔄 Running database migrations..."
python add_created_at_migration.py
python add_media_type_migration.py
python add_channels_migration.py

echo ""
echo "🔗 Associating existing tracks to channels..."
python associate_existing_tracks_to_channels.py

echo ""
echo "🔧 Fixing artist-channel mapping (Artist = Channel)..."
python fix_artist_channel_mapping.py

echo ""
echo "✅ All initialization and migrations completed!"
echo "🚀 Starting Xandfy backend..."
echo ""

# Start the FastAPI application
# --reload removed: it restarted the server (killing running downloads) and watched the 692 GB library.
exec uvicorn app.main:app --host 0.0.0.0 --port 8000 --timeout-keep-alive 30
