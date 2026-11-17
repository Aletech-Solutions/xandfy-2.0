#!/usr/bin/env python3
"""
Migration script to fix artist-channel mapping
RULE: Artist = Channel (one-to-one mapping)
Each artist should have their own channel, and a channel should ONLY contain tracks from that artist.

This script:
1. Creates a channel for each artist if it doesn't exist
2. Reassigns ALL tracks to their correct artist-based channel
3. Reports orphaned channels (channels with no tracks)
"""
import sqlite3
from pathlib import Path
from datetime import datetime

DB_PATH = Path(__file__).parent / "data" / "xandfy.db"


def fix_artist_channel_mapping():
    """Fix artist-channel mapping: Artist = Channel"""
    print("=" * 80)
    print("🔧 FIXING ARTIST-CHANNEL MAPPING")
    print("=" * 80)
    print()
    
    # Check if database exists
    if not DB_PATH.exists():
        print(f"⏭️  Database not found at {DB_PATH}")
        print("   Database will be created automatically on first run.")
        return
    
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    
    try:
        # Check if required tables exist
        cursor.execute("SELECT name FROM sqlite_master WHERE type='table' AND name='tracks'")
        if cursor.fetchone() is None:
            print("⏭️  tracks table doesn't exist yet, skipping migration")
            conn.close()
            return
        
        cursor.execute("SELECT name FROM sqlite_master WHERE type='table' AND name='channels'")
        if cursor.fetchone() is None:
            print("⏭️  channels table doesn't exist yet, skipping migration")
            conn.close()
            return
        
        cursor.execute("SELECT name FROM sqlite_master WHERE type='table' AND name='artists'")
        if cursor.fetchone() is None:
            print("⏭️  artists table doesn't exist yet, skipping migration")
            conn.close()
            return
        
        print("📊 CURRENT STATE:")
        print("-" * 80)
        
        # Get current statistics
        cursor.execute("SELECT COUNT(*) FROM tracks")
        total_tracks = cursor.fetchone()[0]
        
        cursor.execute("SELECT COUNT(*) FROM artists")
        total_artists = cursor.fetchone()[0]
        
        cursor.execute("SELECT COUNT(*) FROM channels")
        total_channels = cursor.fetchone()[0]
        
        cursor.execute("SELECT COUNT(*) FROM tracks WHERE channel_id IS NULL")
        tracks_without_channel = cursor.fetchone()[0]
        
        print(f"   Total tracks: {total_tracks}")
        print(f"   Total artists: {total_artists}")
        print(f"   Total channels: {total_channels}")
        print(f"   Tracks without channel: {tracks_without_channel}")
        
        # Find tracks with mismatched artist-channel
        cursor.execute("""
            SELECT COUNT(*) 
            FROM tracks t
            JOIN artists a ON t.artist_id = a.id
            JOIN channels c ON t.channel_id = c.id
            WHERE a.name != c.name
        """)
        mismatched_tracks = cursor.fetchone()[0]
        
        print(f"   Tracks with wrong channel: {mismatched_tracks}")
        print()
        
        if mismatched_tracks == 0 and tracks_without_channel == 0:
            print("✅ All tracks are already correctly assigned!")
            print("=" * 80)
            conn.close()
            return
        
        print("🔧 FIXING ASSIGNMENTS:")
        print("-" * 80)
        
        # Get all artists
        cursor.execute("SELECT id, name FROM artists")
        artists = cursor.fetchall()
        
        channels_created = 0
        tracks_reassigned = 0
        
        for artist_id, artist_name in artists:
            # Check if channel exists for this artist
            cursor.execute("SELECT id FROM channels WHERE name = ?", (artist_name,))
            channel = cursor.fetchone()
            
            if channel:
                channel_id = channel[0]
            else:
                # Create channel for this artist
                cursor.execute("""
                    INSERT INTO channels (name, description, created_at)
                    VALUES (?, ?, ?)
                """, (artist_name, f"Channel for {artist_name}", datetime.utcnow()))
                channel_id = cursor.lastrowid
                channels_created += 1
                print(f"   ➕ Created channel: {artist_name}")
            
            # Reassign ALL tracks by this artist to the correct channel
            cursor.execute("""
                UPDATE tracks 
                SET channel_id = ?
                WHERE artist_id = ? AND (channel_id IS NULL OR channel_id != ?)
            """, (channel_id, artist_id, channel_id))
            
            affected = cursor.rowcount
            if affected > 0:
                tracks_reassigned += affected
                print(f"   ✓ Reassigned {affected} tracks to {artist_name} channel")
        
        conn.commit()
        
        print()
        print("📊 RESULTS:")
        print("-" * 80)
        print(f"   Channels created: {channels_created}")
        print(f"   Tracks reassigned: {tracks_reassigned}")
        
        # Check for orphaned channels
        cursor.execute("""
            SELECT c.id, c.name, COUNT(t.id) as track_count
            FROM channels c
            LEFT JOIN tracks t ON c.id = t.channel_id
            GROUP BY c.id, c.name
            HAVING COUNT(t.id) = 0
        """)
        orphaned_channels = cursor.fetchall()
        
        if orphaned_channels:
            print()
            print(f"⚠️  ORPHANED CHANNELS (no tracks): {len(orphaned_channels)}")
            for channel_id, channel_name, _ in orphaned_channels:
                print(f"      - {channel_name} (ID: {channel_id})")
            print()
            print("   These channels can be safely deleted if needed.")
            print("   Run: DELETE FROM channels WHERE id IN (...)")
        
        print()
        print("🔍 VERIFICATION:")
        print("-" * 80)
        
        # Verify all tracks have channels
        cursor.execute("SELECT COUNT(*) FROM tracks WHERE channel_id IS NULL")
        tracks_without_channel_after = cursor.fetchone()[0]
        
        # Verify no mismatches
        cursor.execute("""
            SELECT COUNT(*) 
            FROM tracks t
            JOIN artists a ON t.artist_id = a.id
            JOIN channels c ON t.channel_id = c.id
            WHERE a.name != c.name
        """)
        mismatched_tracks_after = cursor.fetchone()[0]
        
        print(f"   Tracks without channel: {tracks_without_channel_after}")
        print(f"   Tracks with wrong channel: {mismatched_tracks_after}")
        
        # Show channel distribution
        cursor.execute("""
            SELECT c.name, COUNT(t.id) as track_count, GROUP_CONCAT(DISTINCT a.name) as artists
            FROM channels c
            LEFT JOIN tracks t ON c.id = t.channel_id
            LEFT JOIN artists a ON t.artist_id = a.id
            GROUP BY c.id, c.name
            HAVING COUNT(t.id) > 0
            ORDER BY track_count DESC
            LIMIT 10
        """)
        
        top_channels = cursor.fetchall()
        
        if top_channels:
            print()
            print("📺 TOP 10 CHANNELS BY TRACK COUNT:")
            for channel_name, track_count, artists_str in top_channels:
                # Check if channel has multiple artists (should not happen after fix)
                artists_list = artists_str.split(',') if artists_str else []
                unique_artists = set(artists_list)
                
                status = "✓" if len(unique_artists) <= 1 else "✗"
                artist_info = f" (Artists: {', '.join(unique_artists)})" if len(unique_artists) > 1 else ""
                print(f"   {status} {channel_name}: {track_count} tracks{artist_info}")
        
        print()
        if tracks_without_channel_after == 0 and mismatched_tracks_after == 0:
            print("=" * 80)
            print("✅ MIGRATION COMPLETED SUCCESSFULLY!")
            print("=" * 80)
            print()
            print("   All tracks are now correctly assigned to artist-based channels.")
            print("   Artist = Channel rule is now enforced.")
        else:
            print("=" * 80)
            print("⚠️  MIGRATION COMPLETED WITH WARNINGS")
            print("=" * 80)
            print()
            if tracks_without_channel_after > 0:
                print(f"   ⚠️  {tracks_without_channel_after} tracks still without channels")
            if mismatched_tracks_after > 0:
                print(f"   ⚠️  {mismatched_tracks_after} tracks still have wrong channels")
        
    except Exception as e:
        print()
        print("=" * 80)
        print(f"❌ MIGRATION FAILED: {e}")
        print("=" * 80)
        conn.rollback()
        raise
    finally:
        conn.close()


if __name__ == "__main__":
    fix_artist_channel_mapping()
