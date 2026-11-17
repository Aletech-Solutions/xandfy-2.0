#!/usr/bin/env python3
"""
Migration script to add media_type, thumbnail_path, and resolution columns to tracks table
Run this once to update existing database schema
"""
import sqlite3
from datetime import datetime
from pathlib import Path

DB_PATH = Path(__file__).parent / "data" / "xandfy.db"

def migrate():
    print("🔄 Starting media type migration...")
    
    # Create data directory if it doesn't exist
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    
    if not DB_PATH.exists():
        print(f"⏭️  Database not found at {DB_PATH}")
        print("   Database will be created automatically on first run.")
        return
    
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    
    # Check if tracks table exists
    cursor.execute("SELECT name FROM sqlite_master WHERE type='table' AND name='tracks'")
    if cursor.fetchone() is None:
        print("⏭️  tracks table doesn't exist yet, skipping migration")
        conn.close()
        return
    
    # Add media_type to tracks table
    try:
        cursor.execute("ALTER TABLE tracks ADD COLUMN media_type TEXT DEFAULT 'audio'")
        cursor.execute("UPDATE tracks SET media_type = 'audio' WHERE media_type IS NULL")
        print("✅ Added media_type to tracks table")
    except sqlite3.OperationalError as e:
        if "duplicate column name" in str(e):
            print("⏭️  tracks.media_type already exists")
        else:
            raise
    
    # Add thumbnail_path to tracks table
    try:
        cursor.execute("ALTER TABLE tracks ADD COLUMN thumbnail_path TEXT")
        print("✅ Added thumbnail_path to tracks table")
    except sqlite3.OperationalError as e:
        if "duplicate column name" in str(e):
            print("⏭️  tracks.thumbnail_path already exists")
        else:
            raise
    
    # Add resolution to tracks table
    try:
        cursor.execute("ALTER TABLE tracks ADD COLUMN resolution TEXT")
        print("✅ Added resolution to tracks table")
    except sqlite3.OperationalError as e:
        if "duplicate column name" in str(e):
            print("⏭️  tracks.resolution already exists")
        else:
            raise
    
    conn.commit()
    conn.close()
    
    print("✅ Media type migration completed successfully!")

if __name__ == "__main__":
    migrate()
