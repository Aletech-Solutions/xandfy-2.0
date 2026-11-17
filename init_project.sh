#!/bin/bash

# Xandfy Project Initialization Script
# This script creates all necessary folders and prepares the environment
# for the first build and run

set -e

echo "🚀 ============================================================================"
echo "🚀 XANDFY PROJECT INITIALIZATION"
echo "🚀 ============================================================================"
echo ""

# Create host directories that will be mounted as volumes
echo "📁 Creating host directories..."
echo ""

# Database directory
if [ ! -d "./database" ]; then
    mkdir -p ./database
    chmod 777 ./database
    echo "✓ Created ./database"
else
    echo "⊙ ./database already exists"
fi

# Music files directory with subdirectories
if [ ! -d "./musics" ]; then
    mkdir -p ./musics
    chmod 777 ./musics
    echo "✓ Created ./musics"
else
    echo "⊙ ./musics already exists"
fi

# Create subdirectories for organization
mkdir -p ./musics/audio
mkdir -p ./musics/video
mkdir -p ./musics/thumbnails
mkdir -p ./musics/covers
mkdir -p ./musics/temp

chmod -R 777 ./musics

echo "✓ Created ./musics/audio"
echo "✓ Created ./musics/video"
echo "✓ Created ./musics/thumbnails"
echo "✓ Created ./musics/covers"
echo "✓ Created ./musics/temp"

echo ""
echo "📄 Creating .env file if not exists..."
if [ ! -f "./backend/.env" ]; then
    cat > ./backend/.env << 'EOF'
SECRET_KEY=dev-secret-key-change-in-production
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=43200
DATABASE_URL=sqlite:////app/data/xandfy.db
MUSIC_STORAGE_PATH=/app/music_files
EOF
    echo "✓ Created ./backend/.env"
else
    echo "⊙ ./backend/.env already exists"
fi

echo ""
echo "🔍 Verifying directory structure..."
echo ""

# Verify all directories exist
dirs=("./database" "./musics" "./musics/audio" "./musics/video" "./musics/thumbnails" "./musics/covers" "./musics/temp")
all_exist=true

for dir in "${dirs[@]}"; do
    if [ -d "$dir" ]; then
        echo "✓ $dir"
    else
        echo "✗ $dir - MISSING!"
        all_exist=false
    fi
done

echo ""
if [ "$all_exist" = true ]; then
    echo "✅ =========================================================================="
    echo "✅ PROJECT INITIALIZATION COMPLETED SUCCESSFULLY"
    echo "✅ =========================================================================="
    echo ""
    echo "📋 Next steps:"
    echo "   1. Run: ./build.sh fast       (to build Docker containers)"
    echo "   2. Run: docker-compose up -d  (to start the application)"
    echo ""
    echo "🎵 Xandfy will be available at:"
    echo "   Frontend: http://localhost:8548"
    echo "   Backend:  http://localhost:8547"
    echo ""
else
    echo "❌ =========================================================================="
    echo "❌ INITIALIZATION FAILED - SOME DIRECTORIES ARE MISSING"
    echo "❌ =========================================================================="
    exit 1
fi
