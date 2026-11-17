#!/bin/bash

# Script para build do Xandfy com diferentes opções
# Uso: ./build.sh [option]

set -e

echo "🚀 Xandfy Build Script"
echo "======================"
echo ""

# Run initialization script first
echo "🔧 Running project initialization..."
if [ -f "./init_project.sh" ]; then
    bash ./init_project.sh
    if [ $? -ne 0 ]; then
        echo "❌ Initialization failed!"
        exit 1
    fi
else
    echo "⚠️  init_project.sh not found, skipping initialization"
fi

echo ""

# Function to build with standard Dockerfile
build_standard() {
    echo "📦 Building with standard Dockerfile..."
    docker-compose build --no-cache
}

# Function to build with fast Dockerfile (alternative registry)
build_fast() {
    echo "⚡ Building with fast Dockerfile (alternative npm registry)..."
    
    # Backup original Dockerfile
    if [ -f frontend/Dockerfile.original ]; then
        echo "⚠️  Backup já existe, pulando..."
    else
        cp frontend/Dockerfile frontend/Dockerfile.original
    fi
    
    # Use fast Dockerfile
    cp frontend/Dockerfile.fast frontend/Dockerfile
    
    # Build
    docker-compose build --no-cache
    
    # Restore original Dockerfile
    mv frontend/Dockerfile.original frontend/Dockerfile
    
    echo "✅ Build completo! Dockerfile original restaurado."
}

# Function to build only backend
build_backend() {
    echo "🔧 Building only backend..."
    docker-compose build --no-cache backend
}

# Function to build only frontend
build_frontend() {
    echo "🎨 Building only frontend..."
    docker-compose build --no-cache frontend
}

# Function to build with cache
build_cache() {
    echo "💾 Building with cache..."
    docker-compose build
}

# Show menu if no argument
if [ $# -eq 0 ]; then
    echo ""
    echo "Opções disponíveis:"
    echo "  standard  - Build normal (pode ter timeout)"
    echo "  fast      - Build com registry alternativo (mais rápido)"
    echo "  backend   - Build apenas backend"
    echo "  frontend  - Build apenas frontend"
    echo "  cache     - Build com cache do Docker"
    echo ""
    echo "Uso: ./build.sh [option]"
    echo "Exemplo: ./build.sh fast"
    exit 0
fi

# Parse argument
case "$1" in
    standard)
        build_standard
        ;;
    fast)
        build_fast
        ;;
    backend)
        build_backend
        ;;
    frontend)
        build_frontend
        ;;
    cache)
        build_cache
        ;;
    *)
        echo "❌ Opção inválida: $1"
        echo "Use: standard, fast, backend, frontend, ou cache"
        exit 1
        ;;
esac

echo ""
echo "✅ Build concluído!"
echo "🚀 Para iniciar: docker-compose up -d"
