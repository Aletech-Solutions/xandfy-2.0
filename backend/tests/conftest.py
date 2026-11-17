import os
import sys

# Must be set BEFORE importing any app module so pydantic-settings picks up
# the test DB instead of the Docker production path (/app/data/xandfy.db).
_TESTS_DIR = os.path.dirname(__file__)
_TEST_DB = os.path.join(_TESTS_DIR, "..", "test.db").replace("\\", "/")
os.environ["DATABASE_URL"] = f"sqlite:///{_TEST_DB}"
os.environ["MUSIC_STORAGE_PATH"] = _TESTS_DIR  # writable, avoids /app/music_files

sys.path.insert(0, os.path.abspath(os.path.join(_TESTS_DIR, "..")))

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from fastapi.testclient import TestClient
from datetime import datetime

from app.database import Base, get_db
from app.main import app
from app.models import Artist, Album, Track, Channel, Subscription, UserActivity

SQLALCHEMY_DATABASE_URL = os.environ["DATABASE_URL"]
engine = create_engine(SQLALCHEMY_DATABASE_URL, connect_args={"check_same_thread": False})
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def override_get_db():
    try:
        db = TestingSessionLocal()
        yield db
    finally:
        db.close()


@pytest.fixture(scope="function")
def test_db():
    Base.metadata.create_all(bind=engine)
    yield
    Base.metadata.drop_all(bind=engine)


@pytest.fixture(scope="function")
def client(test_db):
    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()


@pytest.fixture
def db_session(test_db):
    """Direct DB session for seeding test data."""
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


@pytest.fixture
def registered_user(client):
    """Register a user and return credentials dict."""
    response = client.post("/auth/register", json={
        "username": "testuser",
        "email": "test@example.com",
        "password": "testpassword123",
    })
    assert response.status_code == 201
    return {"username": "testuser", "password": "testpassword123", "id": response.json()["id"]}


@pytest.fixture
def auth_headers(client, registered_user):
    """Bearer token headers for the registered user."""
    response = client.post("/auth/login", data={
        "username": registered_user["username"],
        "password": registered_user["password"],
    })
    assert response.status_code == 200
    token = response.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def sample_artist(db_session):
    artist = Artist(name="Test Artist", created_at=datetime.utcnow())
    db_session.add(artist)
    db_session.commit()
    db_session.refresh(artist)
    return artist


@pytest.fixture
def sample_track(db_session, sample_artist):
    track = Track(
        title="Test Track",
        artist_id=sample_artist.id,
        file_path="/fake/path/test.mp3",
        media_type="audio",
        duration=180,
        created_at=datetime.utcnow(),
    )
    db_session.add(track)
    db_session.commit()
    db_session.refresh(track)
    return track


@pytest.fixture
def sample_video(db_session, sample_artist):
    track = Track(
        title="Test Video",
        artist_id=sample_artist.id,
        file_path="/fake/path/test.mp4",
        media_type="video",
        duration=300,
        thumbnail_path="/fake/thumb.jpg",
        created_at=datetime.utcnow(),
    )
    db_session.add(track)
    db_session.commit()
    db_session.refresh(track)
    return track


@pytest.fixture
def sample_channel(db_session):
    channel = Channel(
        name="Test Channel",
        description="A test channel",
        channel_type="music",
        created_at=datetime.utcnow(),
    )
    db_session.add(channel)
    db_session.commit()
    db_session.refresh(channel)
    return channel


@pytest.fixture
def sample_channel_track(db_session, sample_artist, sample_channel):
    """A track linked to sample_channel."""
    track = Track(
        title="Channel Track",
        artist_id=sample_artist.id,
        channel_id=sample_channel.id,
        file_path="/fake/channel_track.mp3",
        media_type="audio",
        duration=200,
        created_at=datetime.utcnow(),
    )
    db_session.add(track)
    db_session.commit()
    db_session.refresh(track)
    return track
