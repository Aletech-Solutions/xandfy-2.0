#!/bin/bash

# Make all scripts executable
# Run this once after cloning: chmod +x make_executable.sh && ./make_executable.sh

echo "🔧 Making scripts executable..."

chmod +x init_project.sh
chmod +x build.sh
chmod +x setup.sh 2>/dev/null || true
chmod +x backend/entrypoint.sh
chmod +x backend/migrate.sh 2>/dev/null || true

echo "✅ Done! Scripts are now executable:"
echo "   ✓ init_project.sh"
echo "   ✓ build.sh"
echo "   ✓ backend/entrypoint.sh"
echo ""
echo "📋 Next steps:"
echo "   1. Run: ./init_project.sh"
echo "   2. Run: ./build.sh fast"
echo "   3. Run: docker-compose up -d"
