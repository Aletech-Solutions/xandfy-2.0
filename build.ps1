# Script para build do Xandfy com diferentes opções (Windows PowerShell)
# Uso: .\build.ps1 [option]

param(
    [string]$Option = ""
)

$ErrorActionPreference = "Stop"

Write-Host "🚀 Xandfy Build Script" -ForegroundColor Cyan
Write-Host "======================" -ForegroundColor Cyan
Write-Host ""

# Run initialization script first
Write-Host "🔧 Running project initialization..." -ForegroundColor Yellow
if (Test-Path ".\init_project.ps1") {
    & .\init_project.ps1
    if ($LASTEXITCODE -ne 0) {
        Write-Host "❌ Initialization failed!" -ForegroundColor Red
        exit 1
    }
} else {
    Write-Host "⚠️  init_project.ps1 not found, skipping initialization" -ForegroundColor Yellow
}

Write-Host ""

# Function to build with standard Dockerfile
function Build-Standard {
    Write-Host "📦 Building with standard Dockerfile..." -ForegroundColor Yellow
    docker-compose build --no-cache
}

# Function to build with fast Dockerfile (alternative registry)
function Build-Fast {
    Write-Host "⚡ Building with fast Dockerfile (alternative npm registry)..." -ForegroundColor Yellow
    
    # Backup original Dockerfile
    if (Test-Path "frontend\Dockerfile.original") {
        Write-Host "⚠️  Backup já existe, pulando..." -ForegroundColor Yellow
    } else {
        Copy-Item "frontend\Dockerfile" "frontend\Dockerfile.original"
    }
    
    # Use fast Dockerfile
    Copy-Item "frontend\Dockerfile.fast" "frontend\Dockerfile" -Force
    
    # Build
    docker-compose build --no-cache
    
    # Restore original Dockerfile
    if (Test-Path "frontend\Dockerfile.original") {
        Move-Item "frontend\Dockerfile.original" "frontend\Dockerfile" -Force
    }
    
    Write-Host "✅ Build completo! Dockerfile original restaurado." -ForegroundColor Green
}

# Function to build only backend
function Build-Backend {
    Write-Host "🔧 Building only backend..." -ForegroundColor Yellow
    docker-compose build --no-cache backend
}

# Function to build only frontend
function Build-Frontend {
    Write-Host "🎨 Building only frontend..." -ForegroundColor Yellow
    docker-compose build --no-cache frontend
}

# Function to build with cache
function Build-Cache {
    Write-Host "💾 Building with cache..." -ForegroundColor Yellow
    docker-compose build
}

# Show menu if no argument
if ($Option -eq "") {
    Write-Host ""
    Write-Host "Opções disponíveis:" -ForegroundColor Cyan
    Write-Host "  standard  - Build normal (pode ter timeout)" -ForegroundColor White
    Write-Host "  fast      - Build com registry alternativo (mais rápido)" -ForegroundColor White
    Write-Host "  backend   - Build apenas backend" -ForegroundColor White
    Write-Host "  frontend  - Build apenas frontend" -ForegroundColor White
    Write-Host "  cache     - Build com cache do Docker" -ForegroundColor White
    Write-Host ""
    Write-Host "Uso: .\build.ps1 [option]" -ForegroundColor Yellow
    Write-Host "Exemplo: .\build.ps1 fast" -ForegroundColor Yellow
    exit 0
}

# Parse argument
switch ($Option.ToLower()) {
    "standard" {
        Build-Standard
    }
    "fast" {
        Build-Fast
    }
    "backend" {
        Build-Backend
    }
    "frontend" {
        Build-Frontend
    }
    "cache" {
        Build-Cache
    }
    default {
        Write-Host "❌ Opção inválida: $Option" -ForegroundColor Red
        Write-Host "Use: standard, fast, backend, frontend, ou cache" -ForegroundColor Yellow
        exit 1
    }
}

Write-Host ""
Write-Host "✅ Build concluído!" -ForegroundColor Green
Write-Host "🚀 Para iniciar: docker-compose up -d" -ForegroundColor Cyan
Write-Host ""
