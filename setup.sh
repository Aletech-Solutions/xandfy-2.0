#!/bin/bash

# Script para criar as pastas necessárias antes de executar o Docker

echo "Criando pastas para armazenamento..."

# Criar pasta para músicas
mkdir -p ./musics
chmod 777 ./musics

# Criar pasta para banco de dados
mkdir -p ./database
chmod 777 ./database

echo "Pastas criadas com sucesso!"
echo "  - ./musics (arquivos de música)"
echo "  - ./database (banco de dados SQLite)"
echo ""
echo "Agora você pode executar: docker-compose up -d"
