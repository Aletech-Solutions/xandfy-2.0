#!/bin/bash
# Run database migration inside Docker container

echo "🔄 Running database migration..."
docker-compose exec backend python add_created_at_migration.py

if [ $? -eq 0 ]; then
    echo "✅ Migration completed!"
    echo "🔄 Restarting backend..."
    docker-compose restart backend
else
    echo "❌ Migration failed!"
    exit 1
fi
