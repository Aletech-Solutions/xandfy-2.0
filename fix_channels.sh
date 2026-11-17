#!/bin/bash

# Standalone script to fix artist-channel mapping
# Run this to immediately fix incorrect channel assignments

set -e

echo "🔧 ============================================================================"
echo "🔧 FIXING ARTIST-CHANNEL MAPPING"
echo "🔧 ============================================================================"
echo ""
echo "This script will fix the channel assignments to follow the rule:"
echo "   ARTIST = CHANNEL (one-to-one mapping)"
echo ""
echo "Each artist will have their own channel, and channels will only contain"
echo "tracks from that specific artist."
echo ""
echo "Press Ctrl+C to cancel, or Enter to continue..."
read

echo ""
echo "Running migration inside Docker container..."
echo ""

docker-compose exec backend python fix_artist_channel_mapping.py

echo ""
echo "✅ Done! Check the output above for results."
echo ""
