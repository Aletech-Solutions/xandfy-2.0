#!/bin/bash
# Migration script to add channel_type field to channels

echo "=== Xandfy Channel Type Migration ==="
echo ""

# Set environment variable for database path
export DATABASE_PATH="./data/xandfy.db"

# Check if database exists
if [ ! -f "$DATABASE_PATH" ]; then
    echo "✗ Database not found at $DATABASE_PATH"
    echo "Please make sure the application has been initialized."
    exit 1
fi

echo "Database found: $DATABASE_PATH"
echo ""

# Run the migration script
echo "Running migration..."
python3 backend/add_channel_type_migration.py

if [ $? -eq 0 ]; then
    echo ""
    echo "✓ Migration completed successfully!"
    echo ""
    echo "You can now:"
    echo "  1. Restart the backend server"
    echo "  2. Channels will be separated by type (music/video)"
    echo "  3. Homepage will show statistics"
else
    echo ""
    echo "✗ Migration failed. Please check the error messages above."
    exit 1
fi
