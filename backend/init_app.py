#!/usr/bin/env python3
"""
Comprehensive initialization script for Xandfy
Ensures all directories and database tables exist before first run
"""
import os
import sqlite3
from pathlib import Path
from datetime import datetime
import logging

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s | %(levelname)-8s | %(message)s',
    datefmt='%Y-%m-%d %H:%M:%S'
)
logger = logging.getLogger("xandfy.init")


def create_directories():
    """Create all necessary directories for the application"""
    logger.info("=" * 80)
    logger.info("📁 CREATING APPLICATION DIRECTORIES")
    logger.info("=" * 80)
    
    directories = [
        "/app/data",                      # Database directory
        "/app/music_files",               # Main music storage
        "/app/music_files/audio",         # Audio files
        "/app/music_files/video",         # Video files
        "/app/music_files/thumbnails",    # Video thumbnails
        "/app/music_files/covers",        # Album covers
        "/app/music_files/temp",          # Temporary downloads
    ]
    
    for directory in directories:
        try:
            os.makedirs(directory, exist_ok=True)
            os.chmod(directory, 0o777)  # Ensure write permissions
            logger.info(f"✓ {directory}")
        except Exception as e:
            logger.error(f"✗ Failed to create {directory}: {e}")
            raise
    
    logger.info("=" * 80)
    logger.info("✅ ALL DIRECTORIES CREATED")
    logger.info("=" * 80)


def init_database():
    """Initialize database with all required tables"""
    logger.info("=" * 80)
    logger.info("🗄️  INITIALIZING DATABASE")
    logger.info("=" * 80)
    
    db_path = Path("/app/data/xandfy.db")
    
    # Ensure database directory exists
    db_path.parent.mkdir(parents=True, exist_ok=True)
    
    # Check if database exists
    db_exists = db_path.exists()
    
    if db_exists:
        logger.info(f"📊 Database found at {db_path}")
    else:
        logger.info(f"🆕 Creating new database at {db_path}")
    
    conn = sqlite3.connect(str(db_path))
    cursor = conn.cursor()
    
    try:
        # Create users table
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                username VARCHAR UNIQUE NOT NULL,
                email VARCHAR UNIQUE NOT NULL,
                password_hash VARCHAR NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)
        logger.info("✓ users table ready")
        
        # Create artists table
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS artists (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name VARCHAR UNIQUE NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_artists_name ON artists(name)")
        logger.info("✓ artists table ready")
        
        # Create albums table
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS albums (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                title VARCHAR NOT NULL,
                artist_id INTEGER,
                cover_image_path VARCHAR,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY(artist_id) REFERENCES artists(id)
            )
        """)
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_albums_title ON albums(title)")
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_albums_artist ON albums(artist_id)")
        logger.info("✓ albums table ready")
        
        # Create channels table
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS channels (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name VARCHAR UNIQUE NOT NULL,
                description VARCHAR,
                thumbnail_path VARCHAR,
                owner_id INTEGER,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY(owner_id) REFERENCES users(id)
            )
        """)
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_channels_name ON channels(name)")
        logger.info("✓ channels table ready")
        
        # Create tracks table
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS tracks (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                title VARCHAR NOT NULL,
                artist_id INTEGER,
                album_id INTEGER,
                channel_id INTEGER,
                duration INTEGER,
                file_path VARCHAR NOT NULL,
                media_type VARCHAR DEFAULT 'audio',
                thumbnail_path VARCHAR,
                resolution VARCHAR,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY(artist_id) REFERENCES artists(id),
                FOREIGN KEY(album_id) REFERENCES albums(id),
                FOREIGN KEY(channel_id) REFERENCES channels(id)
            )
        """)
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_tracks_title ON tracks(title)")
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_tracks_artist ON tracks(artist_id)")
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_tracks_album ON tracks(album_id)")
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_tracks_channel ON tracks(channel_id)")
        logger.info("✓ tracks table ready")
        
        # Create playlists table
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS playlists (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name VARCHAR NOT NULL,
                owner_id INTEGER,
                is_personal INTEGER DEFAULT 1,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY(owner_id) REFERENCES users(id)
            )
        """)
        logger.info("✓ playlists table ready")
        
        # Create playlist_tracks table
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS playlist_tracks (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                playlist_id INTEGER,
                track_id INTEGER,
                order_index INTEGER DEFAULT 0,
                FOREIGN KEY(playlist_id) REFERENCES playlists(id),
                FOREIGN KEY(track_id) REFERENCES tracks(id)
            )
        """)
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_playlist_tracks_playlist ON playlist_tracks(playlist_id)")
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_playlist_tracks_track ON playlist_tracks(track_id)")
        logger.info("✓ playlist_tracks table ready")
        
        # Create subscriptions table
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS subscriptions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                channel_id INTEGER NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY(user_id) REFERENCES users(id),
                FOREIGN KEY(channel_id) REFERENCES channels(id),
                UNIQUE(user_id, channel_id)
            )
        """)
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_subscriptions_user ON subscriptions(user_id)")
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_subscriptions_channel ON subscriptions(channel_id)")
        logger.info("✓ subscriptions table ready")
        
        conn.commit()
        
        logger.info("=" * 80)
        logger.info("✅ DATABASE INITIALIZED SUCCESSFULLY")
        logger.info("=" * 80)
        
    except Exception as e:
        logger.error(f"❌ Database initialization failed: {e}")
        conn.rollback()
        raise
    finally:
        conn.close()


def verify_setup():
    """Verify that all directories and database are properly set up"""
    logger.info("=" * 80)
    logger.info("🔍 VERIFYING SETUP")
    logger.info("=" * 80)
    
    # Check directories
    required_dirs = [
        "/app/data",
        "/app/music_files",
        "/app/music_files/audio",
        "/app/music_files/video",
        "/app/music_files/thumbnails",
        "/app/music_files/covers",
        "/app/music_files/temp",
    ]
    
    all_dirs_exist = True
    for directory in required_dirs:
        if os.path.exists(directory):
            logger.info(f"✓ {directory} exists")
        else:
            logger.error(f"✗ {directory} missing")
            all_dirs_exist = False
    
    # Check database
    db_path = Path("/app/data/xandfy.db")
    if db_path.exists():
        logger.info(f"✓ Database exists at {db_path}")
        
        # Check tables
        conn = sqlite3.connect(str(db_path))
        cursor = conn.cursor()
        cursor.execute("SELECT name FROM sqlite_master WHERE type='table'")
        tables = [row[0] for row in cursor.fetchall()]
        conn.close()
        
        required_tables = [
            'users', 'artists', 'albums', 'tracks', 
            'playlists', 'playlist_tracks', 'channels', 'subscriptions'
        ]
        
        all_tables_exist = True
        for table in required_tables:
            if table in tables:
                logger.info(f"✓ Table '{table}' exists")
            else:
                logger.error(f"✗ Table '{table}' missing")
                all_tables_exist = False
    else:
        logger.error(f"✗ Database not found at {db_path}")
        all_tables_exist = False
    
    logger.info("=" * 80)
    if all_dirs_exist and all_tables_exist:
        logger.info("✅ VERIFICATION PASSED - ALL REQUIREMENTS MET")
    else:
        logger.error("❌ VERIFICATION FAILED - SOME REQUIREMENTS MISSING")
        raise Exception("Setup verification failed")
    logger.info("=" * 80)


def main():
    """Main initialization function"""
    logger.info("")
    logger.info("🚀 " + "=" * 76)
    logger.info("🚀 XANDFY INITIALIZATION SCRIPT")
    logger.info("🚀 " + "=" * 76)
    logger.info("")
    
    try:
        # Step 1: Create directories
        create_directories()
        
        # Step 2: Initialize database
        init_database()
        
        # Step 3: Verify setup
        verify_setup()
        
        logger.info("")
        logger.info("🎉 " + "=" * 76)
        logger.info("🎉 INITIALIZATION COMPLETED SUCCESSFULLY")
        logger.info("🎉 " + "=" * 76)
        logger.info("")
        
        return 0
        
    except Exception as e:
        logger.error("")
        logger.error("💥 " + "=" * 76)
        logger.error(f"💥 INITIALIZATION FAILED: {e}")
        logger.error("💥 " + "=" * 76)
        logger.error("")
        return 1


if __name__ == "__main__":
    exit(main())
