#!/usr/bin/env python3
"""
Migration script to add channel_type field to channels table
"""
import sqlite3
import os
import sys

def migrate():
    # Get database path
    db_path = os.getenv('DATABASE_PATH', './data/xandfy.db')
    
    if not os.path.exists(db_path):
        print(f"Database not found at {db_path}")
        sys.exit(1)
    
    print(f"Connecting to database: {db_path}")
    conn = sqlite3.connect(db_path)
    cursor = conn.cursor()
    
    try:
        # Check if column already exists
        cursor.execute("PRAGMA table_info(channels)")
        columns = [col[1] for col in cursor.fetchall()]
        
        if 'channel_type' in columns:
            print("✓ channel_type column already exists")
        else:
            print("Adding channel_type column...")
            cursor.execute("""
                ALTER TABLE channels 
                ADD COLUMN channel_type TEXT NOT NULL DEFAULT 'music'
            """)
            print("✓ Added channel_type column")
        
        # Set channel_type based on the media_type of tracks in each channel
        print("\nAnalyzing channels to determine their type...")
        
        # Get all channels
        cursor.execute("SELECT id, name FROM channels")
        channels = cursor.fetchall()
        
        for channel_id, channel_name in channels:
            # Count audio and video tracks for this channel
            cursor.execute("""
                SELECT 
                    SUM(CASE WHEN media_type = 'audio' THEN 1 ELSE 0 END) as audio_count,
                    SUM(CASE WHEN media_type = 'video' THEN 1 ELSE 0 END) as video_count
                FROM tracks
                WHERE channel_id = ?
            """, (channel_id,))
            
            result = cursor.fetchone()
            audio_count = result[0] or 0
            video_count = result[1] or 0
            
            # Determine channel type based on majority of content
            if video_count > audio_count:
                channel_type = 'video'
            else:
                channel_type = 'music'
            
            # Update channel type
            cursor.execute("""
                UPDATE channels 
                SET channel_type = ? 
                WHERE id = ?
            """, (channel_type, channel_id))
            
            print(f"  Channel '{channel_name}': {audio_count} audio, {video_count} video → {channel_type}")
        
        conn.commit()
        print("\n✓ Migration completed successfully!")
        
        # Show summary
        cursor.execute("""
            SELECT channel_type, COUNT(*) 
            FROM channels 
            GROUP BY channel_type
        """)
        print("\nChannel type distribution:")
        for channel_type, count in cursor.fetchall():
            print(f"  {channel_type}: {count} channels")
        
    except Exception as e:
        print(f"✗ Migration failed: {e}")
        conn.rollback()
        sys.exit(1)
    finally:
        conn.close()

if __name__ == "__main__":
    migrate()
