#!/bin/bash

# Xandfy Setup Verification Script for Linux/Mac
# This script verifies that all necessary files and directories are in place

echo ""
echo "🔍 ============================================================================"
echo "🔍 XANDFY SETUP VERIFICATION"
echo "🔍 ============================================================================"
echo ""

all_good=true

# Check for required scripts
echo "📄 Checking for required scripts..."
required_scripts=(
    "init_project.sh"
    "build.sh"
    "docker-compose.yml"
    "backend/init_app.py"
    "backend/entrypoint.sh"
)

for script in "${required_scripts[@]}"; do
    if [ -f "$script" ]; then
        echo "  ✓ $script"
    else
        echo "  ✗ $script - MISSING!"
        all_good=false
    fi
done

echo ""
echo "📁 Checking for documentation..."
required_docs=(
    "FIRST_RUN_GUIDE.md"
    "README.md"
    "docs/CHANGES_SUMMARY.md"
)

for doc in "${required_docs[@]}"; do
    if [ -f "$doc" ]; then
        echo "  ✓ $doc"
    else
        echo "  ✗ $doc - MISSING!"
        all_good=false
    fi
done

echo ""
echo "🐳 Checking Docker availability..."
if command -v docker &> /dev/null; then
    docker_version=$(docker --version)
    echo "  ✓ Docker installed: $docker_version"
else
    echo "  ✗ Docker not found!"
    all_good=false
fi

if command -v docker-compose &> /dev/null; then
    compose_version=$(docker-compose --version)
    echo "  ✓ Docker Compose installed: $compose_version"
else
    echo "  ✗ Docker Compose not found!"
    all_good=false
fi

echo ""
echo "📂 Checking directory structure..."
if [ -d "./database" ]; then
    echo "  ✓ ./database exists"
else
    echo "  ⚠ ./database doesn't exist (will be created by init_project.sh)"
fi

if [ -d "./musics" ]; then
    echo "  ✓ ./musics exists"
else
    echo "  ⚠ ./musics doesn't exist (will be created by init_project.sh)"
fi

echo ""
echo "🔐 Checking script permissions..."
executable_scripts=(
    "init_project.sh"
    "build.sh"
    "backend/entrypoint.sh"
)

for script in "${executable_scripts[@]}"; do
    if [ -f "$script" ]; then
        if [ -x "$script" ]; then
            echo "  ✓ $script is executable"
        else
            echo "  ⚠ $script is not executable (run: chmod +x $script)"
        fi
    fi
done

echo ""
if [ "$all_good" = true ]; then
    echo "✅ =========================================================================="
    echo "✅ VERIFICATION PASSED - READY TO BUILD"
    echo "✅ =========================================================================="
    echo ""
    echo "📋 Next steps:"
    echo "   1. Make scripts executable: chmod +x *.sh backend/*.sh"
    echo "   2. Run: ./init_project.sh      (initialize directories)"
    echo "   3. Run: ./build.sh fast        (build containers)"
    echo "   4. Run: docker-compose up -d   (start application)"
    echo ""
    echo "📖 For detailed instructions, see: FIRST_RUN_GUIDE.md"
else
    echo "❌ =========================================================================="
    echo "❌ VERIFICATION FAILED - SOME REQUIREMENTS MISSING"
    echo "❌ =========================================================================="
    echo ""
    echo "Please install missing dependencies and try again."
fi

echo ""
