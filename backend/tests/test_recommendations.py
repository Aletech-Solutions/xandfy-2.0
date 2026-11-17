import pytest
from datetime import datetime
from app.models import Artist, Track, Channel, UserActivity


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _register_and_login(client, username="recouser", email="reco@example.com"):
    client.post("/auth/register", json={
        "username": username, "email": email, "password": "pass1234"
    })
    r = client.post("/auth/login", data={"username": username, "password": "pass1234"})
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


def _get_user_id(client, headers):
    """Resolve the user id from /auth/me or by re-parsing token — we use playlists as proxy."""
    r = client.get("/playlists", headers=headers)
    assert r.status_code == 200
    # We don't have /auth/me, so we'll look it up via the DB fixture approach.
    # The caller should pass db_session instead; helper kept for completeness.


# ---------------------------------------------------------------------------
# GET /recommendations/tracks
# ---------------------------------------------------------------------------

class TestRecommendedTracks:
    def test_cold_start_returns_list(self, client, sample_track):
        headers = _register_and_login(client)
        r = client.get("/recommendations/tracks", headers=headers)
        assert r.status_code == 200
        assert isinstance(r.json(), list)

    def test_cold_start_returns_recent_tracks(self, client, sample_track):
        headers = _register_and_login(client)
        r = client.get("/recommendations/tracks", headers=headers)
        assert r.status_code == 200
        titles = [t["title"] for t in r.json()]
        assert "Test Track" in titles

    def test_cold_start_filter_by_media_type_audio(self, client, sample_track, sample_video):
        headers = _register_and_login(client)
        r = client.get("/recommendations/tracks?media_type=audio", headers=headers)
        assert r.status_code == 200
        for t in r.json():
            assert t["media_type"] == "audio"

    def test_cold_start_filter_by_media_type_video(self, client, sample_track, sample_video):
        headers = _register_and_login(client)
        r = client.get("/recommendations/tracks?media_type=video", headers=headers)
        assert r.status_code == 200
        for t in r.json():
            assert t["media_type"] == "video"

    def test_personalized_excludes_worn_out_tracks(self, client, db_session, sample_track):
        """Tracks played >= 3 times should be excluded from recommendations."""
        headers = _register_and_login(client)
        # Record 3 plays to hit the PLAYED_THRESHOLD
        client.post(f"/tracks/{sample_track.id}/play", headers=headers)
        client.post(f"/tracks/{sample_track.id}/play", headers=headers)
        client.post(f"/tracks/{sample_track.id}/play", headers=headers)

        # Add a second fresh track from the same artist so we don't cold-start
        fresh = Track(
            title="Fresh Track",
            artist_id=sample_track.artist_id,
            file_path="/fake/fresh.mp3",
            media_type="audio",
            duration=120,
            created_at=datetime.utcnow(),
        )
        db_session.add(fresh)
        db_session.commit()

        r = client.get("/recommendations/tracks", headers=headers)
        assert r.status_code == 200
        ids = [t["id"] for t in r.json()]
        assert sample_track.id not in ids

    def test_limit_parameter(self, client, sample_track):
        headers = _register_and_login(client)
        r = client.get("/recommendations/tracks?limit=1", headers=headers)
        assert r.status_code == 200
        assert len(r.json()) <= 1

    def test_invalid_limit_returns_422(self, client):
        headers = _register_and_login(client)
        r = client.get("/recommendations/tracks?limit=999", headers=headers)
        assert r.status_code == 422

    def test_unauthenticated_returns_403(self, client, sample_track):
        r = client.get("/recommendations/tracks")
        assert r.status_code == 403

    def test_response_items_have_required_fields(self, client, sample_track):
        headers = _register_and_login(client)
        r = client.get("/recommendations/tracks", headers=headers)
        assert r.status_code == 200
        assert len(r.json()) > 0
        track = r.json()[0]
        assert "id" in track
        assert "title" in track
        assert "media_type" in track
        assert "file_path" in track


# ---------------------------------------------------------------------------
# GET /recommendations/channels
# ---------------------------------------------------------------------------

class TestRecommendedChannels:
    def test_cold_start_returns_list(self, client, sample_channel):
        headers = _register_and_login(client)
        r = client.get("/recommendations/channels", headers=headers)
        assert r.status_code == 200
        assert isinstance(r.json(), list)

    def test_cold_start_includes_unsubscribed_channels(self, client, sample_channel):
        headers = _register_and_login(client)
        r = client.get("/recommendations/channels", headers=headers)
        assert r.status_code == 200
        ids = [c["id"] for c in r.json()]
        assert sample_channel.id in ids

    def test_subscribed_channel_excluded(self, client, sample_channel):
        headers = _register_and_login(client)
        client.post(f"/channels/{sample_channel.id}/subscribe", headers=headers)
        r = client.get("/recommendations/channels", headers=headers)
        assert r.status_code == 200
        ids = [c["id"] for c in r.json()]
        assert sample_channel.id not in ids

    def test_response_items_have_required_fields(self, client, sample_channel):
        headers = _register_and_login(client)
        r = client.get("/recommendations/channels", headers=headers)
        assert r.status_code == 200
        assert len(r.json()) > 0
        ch = r.json()[0]
        assert "id" in ch
        assert "name" in ch
        assert "subscriber_count" in ch
        assert "track_count" in ch
        assert "is_subscribed" in ch

    def test_unauthenticated_returns_403(self, client):
        r = client.get("/recommendations/channels")
        assert r.status_code == 403


# ---------------------------------------------------------------------------
# GET /recommendations/homepage
# ---------------------------------------------------------------------------

class TestHomepage:
    def test_homepage_returns_200(self, client, sample_track, sample_channel):
        headers = _register_and_login(client)
        r = client.get("/recommendations/homepage", headers=headers)
        assert r.status_code == 200

    def test_homepage_response_structure(self, client, sample_track, sample_channel):
        headers = _register_and_login(client)
        r = client.get("/recommendations/homepage", headers=headers)
        data = r.json()
        assert "continue_listening" in data
        assert "recommended_tracks" in data
        assert "recommended_videos" in data
        assert "recommended_channels" in data
        assert "subscribed_new" in data
        assert "stats" in data

    def test_homepage_stats_structure(self, client, sample_track, sample_video):
        headers = _register_and_login(client)
        r = client.get("/recommendations/homepage", headers=headers)
        stats = r.json()["stats"]
        assert "audio" in stats
        assert "video" in stats
        assert "channels" in stats
        assert "count" in stats["audio"]
        assert "hours" in stats["audio"]

    def test_homepage_stats_counts_are_correct(self, client, sample_track, sample_video):
        headers = _register_and_login(client)
        r = client.get("/recommendations/homepage", headers=headers)
        stats = r.json()["stats"]
        assert stats["audio"]["count"] >= 1
        assert stats["video"]["count"] >= 1

    def test_homepage_continue_listening_empty_for_new_user(self, client, sample_track):
        headers = _register_and_login(client)
        r = client.get("/recommendations/homepage", headers=headers)
        assert r.json()["continue_listening"] == []

    def test_homepage_continue_listening_after_play(self, client, sample_track):
        headers = _register_and_login(client)
        client.post(f"/tracks/{sample_track.id}/play", headers=headers)
        r = client.get("/recommendations/homepage", headers=headers)
        ids = [t["id"] for t in r.json()["continue_listening"]]
        assert sample_track.id in ids

    def test_homepage_recommended_tracks_are_serialized(self, client, sample_track):
        """Tracks must be plain dicts, not raw ORM objects (regression for 500 error)."""
        headers = _register_and_login(client)
        r = client.get("/recommendations/homepage", headers=headers)
        assert r.status_code == 200
        for t in r.json()["recommended_tracks"]:
            assert isinstance(t, dict)
            assert "id" in t
            assert "title" in t

    def test_homepage_subscribed_new_empty_when_no_subscriptions(self, client, sample_channel_track):
        headers = _register_and_login(client)
        r = client.get("/recommendations/homepage", headers=headers)
        assert r.json()["subscribed_new"] == []

    def test_homepage_subscribed_new_after_subscribing(self, client, sample_channel, sample_channel_track):
        headers = _register_and_login(client)
        client.post(f"/channels/{sample_channel.id}/subscribe", headers=headers)
        r = client.get("/recommendations/homepage", headers=headers)
        assert r.status_code == 200
        ids = [t["id"] for t in r.json()["subscribed_new"]]
        assert sample_channel_track.id in ids

    def test_homepage_unauthenticated_returns_403(self, client):
        r = client.get("/recommendations/homepage")
        assert r.status_code == 403
