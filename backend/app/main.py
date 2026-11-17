import logging
import sys
from datetime import datetime
from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from apscheduler.schedulers.background import BackgroundScheduler
from apscheduler.triggers.interval import IntervalTrigger
from .database import engine, Base
from .config import get_settings
import os

settings = get_settings()
scheduler = BackgroundScheduler()

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s | %(levelname)-8s | %(name)-20s | %(message)s',
    datefmt='%Y-%m-%d %H:%M:%S',
    handlers=[logging.StreamHandler(sys.stdout)]
)
logger = logging.getLogger("xandfy.main")

logger.info("=" * 80)
logger.info("🎵 XANDFY BACKEND STARTING")
logger.info("=" * 80)

# ---------------------------------------------------------------------------
# Explicitly import ALL models so they register with Base before create_all.
# This must happen before any router import to avoid partial metadata.
# ---------------------------------------------------------------------------
from .models import User, Artist, Album, Track, Channel, Playlist, PlaylistTrack, Subscription, UserActivity  # noqa: F401

app = FastAPI(title="Xandfy API", version="2.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def log_requests(request: Request, call_next):
    start_time = datetime.now()
    client_host = request.client.host if request.client else "testclient"
    logger.info(f"→ {request.method:6s} {request.url.path} | Client: {client_host}")
    try:
        response = await call_next(request)
        duration = (datetime.now() - start_time).total_seconds()
        status_emoji = "✓" if response.status_code < 400 else "✗"
        logger.info(
            f"← {status_emoji} {request.method:6s} {request.url.path} | "
            f"Status: {response.status_code} | Duration: {duration:.3f}s"
        )
        return response
    except Exception as e:
        duration = (datetime.now() - start_time).total_seconds()
        logger.error(
            f"← ✗ {request.method:6s} {request.url.path} | "
            f"Error: {str(e)} | Duration: {duration:.3f}s",
            exc_info=True
        )
        origin = request.headers.get("origin", "*")
        response = JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content={"detail": "Internal server error"}
        )
        response.headers["Access-Control-Allow-Origin"] = origin
        response.headers["Access-Control-Allow-Credentials"] = "true"
        return response


# Register all routers
logger.info("Registering API routers...")
from .routers import auth, tracks, artists, playlists, youtube, scanner, channels, recommendations  # noqa: E402
app.include_router(auth.router)
app.include_router(tracks.router)
app.include_router(artists.router)
app.include_router(playlists.router)
app.include_router(youtube.router)
app.include_router(scanner.router)
app.include_router(channels.router)
app.include_router(recommendations.router)
logger.info("✓ All routers registered")


def _init_db():
    """Create all tables and run idempotent migrations.

    Safe to call multiple times (create_all is a no-op when tables exist).
    Called once at startup and again inside startup_event so it also works
    after a hot-reload or when the DB file is deleted while running.
    """
    from sqlalchemy import text

    logger.info("Initializing database tables...")
    Base.metadata.create_all(bind=engine)
    logger.info("✓ Database tables ready")

    logger.info("Running startup migrations...")
    with engine.connect() as conn:
        # Add channels.channel_type if the DB was created by an old init_app.py
        result = conn.execute(text("PRAGMA table_info(channels)"))
        existing_cols = {row[1] for row in result.fetchall()}
        if "channel_type" not in existing_cols:
            conn.execute(text(
                "ALTER TABLE channels ADD COLUMN channel_type TEXT NOT NULL DEFAULT 'music'"
            ))
            conn.commit()
            logger.info("✓ Migration: added channels.channel_type")
        else:
            logger.info("✓ Migration check: channel_type already present")

        # Keep channel_type in sync with actual track media_type distribution
        conn.execute(text("""
            UPDATE channels
            SET channel_type = CASE
                WHEN (
                    SELECT COUNT(*) FROM tracks
                    WHERE tracks.channel_id = channels.id
                      AND tracks.media_type = 'video'
                ) > (
                    SELECT COUNT(*) FROM tracks
                    WHERE tracks.channel_id = channels.id
                      AND tracks.media_type = 'audio'
                ) THEN 'video'
                ELSE 'music'
            END
            WHERE EXISTS (
                SELECT 1 FROM tracks WHERE tracks.channel_id = channels.id
            )
        """))
        conn.commit()
        logger.info("✓ Migration: channel types synced")

        # Ensure user_activity table exists (create_all handles new installs;
        # this covers existing DBs that were created before this model was added)
        conn.execute(text("""
            CREATE TABLE IF NOT EXISTS user_activity (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL REFERENCES users(id),
                track_id INTEGER NOT NULL REFERENCES tracks(id),
                play_count INTEGER NOT NULL DEFAULT 1,
                last_played_at DATETIME NOT NULL,
                CONSTRAINT uq_user_track UNIQUE (user_id, track_id)
            )
        """))
        conn.execute(text(
            "CREATE INDEX IF NOT EXISTS ix_user_activity_user_id ON user_activity (user_id)"
        ))
        conn.execute(text(
            "CREATE INDEX IF NOT EXISTS ix_user_activity_track_id ON user_activity (track_id)"
        ))
        conn.commit()
        logger.info("✓ Migration: user_activity table ready")
    logger.info("✓ Startup migrations complete")


# Run once at import time so the DB is ready before any request arrives
os.makedirs(settings.MUSIC_STORAGE_PATH, exist_ok=True)
_init_db()


@app.on_event("startup")
async def startup_event():
    # Re-run DB init in case the file was deleted while the process was alive
    # (uvicorn reload or Docker restart without full container rebuild)
    _init_db()

    logger.info("=" * 80)
    logger.info("✅ XANDFY API READY")
    logger.info(f"   Version:    2.0.0")
    logger.info(f"   Music Path: {settings.MUSIC_STORAGE_PATH}")
    logger.info(f"   Database:   {settings.DATABASE_URL}")
    logger.info("=" * 80)

    from .jobs.music_scanner import run_scan
    import threading

    def _clear_missing_thumbnails():
        """Clear thumbnail_path when the image file is gone, so the track is
        treated as "no thumbnail" (videos without one are hidden)."""
        from .database import SessionLocal
        from .models import Track
        db = SessionLocal()
        try:
            cleared = 0
            for t in db.query(Track).filter(Track.thumbnail_path.isnot(None), Track.thumbnail_path != ""):
                if not os.path.exists(t.thumbnail_path):
                    t.thumbnail_path = None
                    cleared += 1
            if cleared:
                db.commit()
            logger.info(f"✓ Thumbnail check: {cleared} missing thumbnail file(s) cleared")
        except Exception as e:
            db.rollback()
            logger.error(f"✗ Thumbnail check failed: {e}")
        finally:
            db.close()

    def _initial_scan():
        _clear_missing_thumbnails()
        try:
            logger.info("🔄 Initial media scan started (background thread)...")
            stats = run_scan()
            logger.info(f"✓ Initial scan done: {stats.get('new_files', 0)} new files indexed")
        except Exception as e:
            logger.error(f"✗ Initial scan failed: {e}")

    threading.Thread(target=_initial_scan, daemon=True, name="initial-scan").start()

    scheduler.add_job(
        run_scan,
        trigger=IntervalTrigger(minutes=5),
        id='music_scanner',
        name='Music Directory Scanner',
        replace_existing=True
    )
    scheduler.start()
    logger.info("✓ Scanner scheduled (every 5 minutes)")
    logger.info("=" * 80)


@app.on_event("shutdown")
async def shutdown_event():
    logger.info("🛑 XANDFY SHUTTING DOWN")
    if scheduler.running:
        scheduler.shutdown()
        logger.info("✓ Scheduler stopped")


@app.get("/")
def read_root():
    return {"message": "Welcome to Xandfy API", "version": "2.0.0", "status": "running"}


@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "version": "2.0.0",
        "music_path": settings.MUSIC_STORAGE_PATH,
        "music_path_exists": os.path.exists(settings.MUSIC_STORAGE_PATH),
    }
