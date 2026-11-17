"""
Script to associate existing tracks with channels based on their artist names
"""
import os
import sqlite3
from pathlib import Path

# Create data directory if it doesn't exist
data_dir = Path("data")
data_dir.mkdir(exist_ok=True)

# Database path
db_path = "data/xandfy.db"

def associate_tracks_to_channels():
    """Associate existing tracks with channels based on artist names"""
    print("🔄 Associating existing tracks to channels...")
    
    # Check if database exists
    if not Path(db_path).exists():
        print("⏭️  Database not found, skipping association")
        return
    
    conn = sqlite3.connect(db_path)
    cursor = conn.cursor()
    
    try:
        # Check if required tables exist
        cursor.execute("SELECT name FROM sqlite_master WHERE type='table' AND name='tracks'")
        if cursor.fetchone() is None:
            print("⏭️  tracks table doesn't exist yet, skipping association")
            conn.close()
            return
        
        cursor.execute("SELECT name FROM sqlite_master WHERE type='table' AND name='channels'")
        if cursor.fetchone() is None:
            print("⏭️  channels table doesn't exist yet, skipping association")
            conn.close()
            return
        
        # Get all tracks without channel_id
        cursor.execute("""
            SELECT t.id, t.title, t.artist_id, a.name
            FROM tracks t
            JOIN artists a ON t.artist_id = a.id
            WHERE t.channel_id IS NULL
        """)
        
        tracks_without_channel = cursor.fetchall()
        
        if not tracks_without_channel:
            print("   ✓ All tracks already have channels assigned")
            return
        
        print(f"   Found {len(tracks_without_channel)} tracks without channels")
        
        created_channels = 0
        updated_tracks = 0
        
        # Group tracks by artist
        artists_processed = set()
        
        for track_id, track_title, artist_id, artist_name in tracks_without_channel:
            if artist_id in artists_processed:
                continue
            
            artists_processed.add(artist_id)
            
            # Check if channel already exists for this artist
            cursor.execute("""
                SELECT id FROM channels WHERE name = ?
            """, (artist_name,))
            
            channel = cursor.fetchone()
            
            if channel:
                channel_id = channel[0]
                print(f"   ↻ Using existing channel: {artist_name}")
            else:
                # Create channel for this artist
                cursor.execute("""
                    INSERT INTO channels (name, description)
                    VALUES (?, ?)
                """, (artist_name, f"Auto-created channel for {artist_name}"))
                
                channel_id = cursor.lastrowid
                created_channels += 1
                print(f"   ➕ Created channel: {artist_name}")
            
            # Update all tracks by this artist
            cursor.execute("""
                UPDATE tracks 
                SET channel_id = ?
                WHERE artist_id = ? AND channel_id IS NULL
            """, (channel_id, artist_id))
            
            affected = cursor.rowcount
            updated_tracks += affected
            print(f"      ✓ Associated {affected} tracks")
        
        conn.commit()
        
        print("=" * 60)
        print("✅ Association completed successfully!")
        print(f"   Channels created: {created_channels}")
        print(f"   Tracks updated: {updated_tracks}")
        print("=" * 60)
        
    except Exception as e:
        print(f"❌ Association failed: {e}")
        conn.rollback()
        raise
    finally:
        conn.close()


def verify_associations():
    """Verify the associations"""
    print("\n🔍 Verifying associations...")
    
    # Check if database exists
    if not Path(db_path).exists():
        print("⏭️  Database not found, skipping verification")
        return
    
    conn = sqlite3.connect(db_path)
    cursor = conn.cursor()
    
    try:
        # Check if required tables exist
        cursor.execute("SELECT name FROM sqlite_master WHERE type='table' AND name='tracks'")
        if cursor.fetchone() is None:
            print("⏭️  tracks table doesn't exist yet, skipping verification")
            conn.close()
            return
        
        cursor.execute("SELECT name FROM sqlite_master WHERE type='table' AND name='channels'")
        if cursor.fetchone() is None:
            print("⏭️  channels table doesn't exist yet, skipping verification")
            conn.close()
            return
        
        # Continue with verification
        # Count total tracks
        cursor.execute("SELECT COUNT(*) FROM tracks")
        total_tracks = cursor.fetchone()[0]
        
        # Count tracks with channels
        cursor.execute("SELECT COUNT(*) FROM tracks WHERE channel_id IS NOT NULL")
        tracks_with_channel = cursor.fetchone()[0]
        
        # Count tracks without channels
        cursor.execute("SELECT COUNT(*) FROM tracks WHERE channel_id IS NULL")
        tracks_without_channel = cursor.fetchone()[0]
        
        # Count total channels
        cursor.execute("SELECT COUNT(*) FROM channels")
        total_channels = cursor.fetchone()[0]
        
        print(f"   Total tracks: {total_tracks}")
        print(f"   Tracks with channel: {tracks_with_channel}")
        print(f"   Tracks without channel: {tracks_without_channel}")
        print(f"   Total channels: {total_channels}")
        
        # Show channels with track count
        cursor.execute("""
            SELECT c.name, COUNT(t.id) as track_count
            FROM channels c
            LEFT JOIN tracks t ON c.id = t.channel_id
            GROUP BY c.id, c.name
            ORDER BY track_count DESC
        """)
        
        channels = cursor.fetchall()
        
        if channels:
            print("\n📊 Channels and track counts:")
            for channel_name, track_count in channels:
                print(f"   - {channel_name}: {track_count} tracks")
        
    finally:
        conn.close()


if __name__ == "__main__":
    associate_tracks_to_channels()
    verify_associations()
