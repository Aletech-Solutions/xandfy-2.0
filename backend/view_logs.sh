#!/bin/bash

# Script para visualizar logs do Xandfy backend

echo "=========================================="
echo "  XANDFY BACKEND LOGS VIEWER"
echo "=========================================="
echo ""

# Função para mostrar menu
show_menu() {
    echo "Escolha uma opção:"
    echo "1) Ver logs em tempo real (live)"
    echo "2) Ver últimas 50 linhas"
    echo "3) Ver últimas 100 linhas"
    echo "4) Ver últimas 200 linhas"
    echo "5) Ver logs dos últimos 5 minutos"
    echo "6) Ver logs dos últimos 10 minutos"
    echo "7) Ver todos os logs"
    echo "8) Buscar por erro (grep 'error')"
    echo "9) Buscar por 'yt-dlp'"
    echo "10) Buscar por 'Job'"
    echo "0) Sair"
    echo ""
}

# Loop do menu
while true; do
    show_menu
    read -p "Digite sua escolha: " choice
    echo ""
    
    case $choice in
        1)
            echo "📡 Mostrando logs em tempo real (Ctrl+C para sair)..."
            echo ""
            docker logs -f xandfy-2.0-backend-1
            ;;
        2)
            echo "📄 Últimas 50 linhas:"
            echo ""
            docker logs xandfy-2.0-backend-1 --tail 50
            ;;
        3)
            echo "📄 Últimas 100 linhas:"
            echo ""
            docker logs xandfy-2.0-backend-1 --tail 100
            ;;
        4)
            echo "📄 Últimas 200 linhas:"
            echo ""
            docker logs xandfy-2.0-backend-1 --tail 200
            ;;
        5)
            echo "⏰ Logs dos últimos 5 minutos:"
            echo ""
            docker logs xandfy-2.0-backend-1 --since 5m
            ;;
        6)
            echo "⏰ Logs dos últimos 10 minutos:"
            echo ""
            docker logs xandfy-2.0-backend-1 --since 10m
            ;;
        7)
            echo "📚 Todos os logs:"
            echo ""
            docker logs xandfy-2.0-backend-1
            ;;
        8)
            echo "🔍 Buscando erros..."
            echo ""
            docker logs xandfy-2.0-backend-1 2>&1 | grep -i "error\|fail\|exception"
            ;;
        9)
            echo "🔍 Buscando 'yt-dlp'..."
            echo ""
            docker logs xandfy-2.0-backend-1 2>&1 | grep -i "yt-dlp"
            ;;
        10)
            echo "🔍 Buscando 'Job'..."
            echo ""
            docker logs xandfy-2.0-backend-1 2>&1 | grep -i "job"
            ;;
        0)
            echo "Saindo..."
            exit 0
            ;;
        *)
            echo "❌ Opção inválida!"
            ;;
    esac
    
    echo ""
    read -p "Pressione ENTER para continuar..."
    echo ""
done
