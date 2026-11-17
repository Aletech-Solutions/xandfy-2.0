#!/usr/bin/env python3
"""
Migration script to add created_at columns to existing tables
Run this once to update existing database schema
"""
import sqlite3
from datetime import datetime
from pathlib import Path

DB_PATH = Path(__file__).parent / "data" / "xandfy.db"

def migrate():
    print("🔄 Starting database migration...")
    
    # Create data directory if it doesn't exist
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    
    if not DB_PATH.exists():
        print(f"⏭️  Database not found at {DB_PATH}")
        print("   Database will be created automatically on first run.")
        return
    
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    
    # Check if artists table exists
    cursor.execute("SELECT name FROM sqlite_master WHERE type='table' AND name='artists'")
    if cursor.fetchone() is None:
        print("⏭️  artists table doesn't exist yet, skipping migration")
        conn.close()
        return
    
    # Add created_at to artists table
    try:
        cursor.execute("ALTER TABLE artists ADD COLUMN created_at TIMESTAMP")
        cursor.execute("UPDATE artists SET created_at = ? WHERE created_at IS NULL", (datetime.utcnow(),))
        print("✅ Added created_at to artists table")
    except sqlite3.OperationalError as e:
        if "duplicate column name" in str(e):
            print("⏭️  artists.created_at already exists")
        else:
            raise
    
    # Add created_at to albums table
    try:
        cursor.execute("ALTER TABLE albums ADD COLUMN created_at TIMESTAMP")
        cursor.execute("UPDATE albums SET created_at = ? WHERE created_at IS NULL", (datetime.utcnow(),))
        print("✅ Added created_at to albums table")
    except sqlite3.OperationalError as e:
        if "duplicate column name" in str(e):
            print("⏭️  albums.created_at already exists")
        else:
            raise
    
    # Add created_at to tracks table
    try:
        cursor.execute("ALTER TABLE tracks ADD COLUMN created_at TIMESTAMP")
        cursor.execute("UPDATE tracks SET created_at = ? WHERE created_at IS NULL", (datetime.utcnow(),))
        print("✅ Added created_at to tracks table")
    except sqlite3.OperationalError as e:
        if "duplicate column name" in str(e):
            print("⏭️  tracks.created_at already exists")
        else:
            raise
    
    conn.commit()
    conn.close()
    
    print("✅ Migration completed successfully!")

if __name__ == "__main__":
    migrate()
