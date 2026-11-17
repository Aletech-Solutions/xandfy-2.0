"""
Migration script to add Channels and Subscriptions tables
"""
import os
import sqlite3
from pathlib import Path

# Create data directory if it doesn't exist
data_dir = Path("data")
data_dir.mkdir(exist_ok=True)

# Database path
db_path = "data/xandfy.db"

def migrate():
    """Add channels and subscriptions tables"""
    print("🔄 Running channels migration...")
    
    # Check if database exists
    if not Path(db_path).exists():
        print("⏭️  Database not found, will be created by init script")
        return
    
    conn = sqlite3.connect(db_path)
    cursor = conn.cursor()
    
    try:
        # Check if channels table exists
        cursor.execute("""
            SELECT name FROM sqlite_master 
            WHERE type='table' AND name='channels'
        """)
        
        if cursor.fetchone() is None:
            print("   Creating channels table...")
            cursor.execute("""
                CREATE TABLE channels (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    name VARCHAR UNIQUE NOT NULL,
                    description VARCHAR,
                    thumbnail_path VARCHAR,
                    owner_id INTEGER,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    FOREIGN KEY(owner_id) REFERENCES users(id)
                )
            """)
            print("   ✓ channels table created")
        else:
            print("   ⊙ channels table already exists")
        
        # Check if subscriptions table exists
        cursor.execute("""
            SELECT name FROM sqlite_master 
            WHERE type='table' AND name='subscriptions'
        """)
        
        if cursor.fetchone() is None:
            print("   Creating subscriptions table...")
            cursor.execute("""
                CREATE TABLE subscriptions (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    user_id INTEGER NOT NULL,
                    channel_id INTEGER NOT NULL,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    FOREIGN KEY(user_id) REFERENCES users(id),
                    FOREIGN KEY(channel_id) REFERENCES channels(id),
                    UNIQUE(user_id, channel_id)
                )
            """)
            print("   ✓ subscriptions table created")
        else:
            print("   ⊙ subscriptions table already exists")
        
        # Check if channel_id column exists in tracks table
        cursor.execute("PRAGMA table_info(tracks)")
        columns = [col[1] for col in cursor.fetchall()]
        
        if 'channel_id' not in columns:
            print("   Adding channel_id column to tracks table...")
            cursor.execute("""
                ALTER TABLE tracks ADD COLUMN channel_id INTEGER REFERENCES channels(id)
            """)
            print("   ✓ channel_id column added")
        else:
            print("   ⊙ channel_id column already exists")
        
        # Create indexes for better performance
        print("   Creating indexes...")
        
        try:
            cursor.execute("""
                CREATE INDEX IF NOT EXISTS idx_channels_name ON channels(name)
            """)
            cursor.execute("""
                CREATE INDEX IF NOT EXISTS idx_subscriptions_user ON subscriptions(user_id)
            """)
            cursor.execute("""
                CREATE INDEX IF NOT EXISTS idx_subscriptions_channel ON subscriptions(channel_id)
            """)
            cursor.execute("""
                CREATE INDEX IF NOT EXISTS idx_tracks_channel ON tracks(channel_id)
            """)
            print("   ✓ indexes created")
        except sqlite3.OperationalError as e:
            print(f"   ⊙ Some indexes already exist: {e}")
        
        conn.commit()
        print("✅ Migration completed successfully!")
        
    except Exception as e:
        print(f"❌ Migration failed: {e}")
        conn.rollback()
        raise
    finally:
        conn.close()


if __name__ == "__main__":
    migrate()
