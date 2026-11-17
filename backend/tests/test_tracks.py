import pytest


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _register_and_login(client, username="trackuser", email="track@example.com"):
    client.post("/auth/register", json={
        "username": username, "email": email, "password": "pass1234"
    })
    r = client.post("/auth/login", data={"username": username, "password": "pass1234"})
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


# ---------------------------------------------------------------------------
# GET /tracks/search
# ---------------------------------------------------------------------------

class TestSearchTracks:
    def test_search_returns_paginated_structure(self, client, sample_track):
        headers = _register_and_login(client)
        r = client.get("/tracks/search", headers=headers)
        assert r.status_code == 200
        data = r.json()
        assert "items" in data
        assert "total" in data
        assert "skip" in data
        assert "limit" in data
        assert "has_more" in data

    def test_search_finds_seeded_track(self, client, sample_track):
        headers = _register_and_login(client)
        r = client.get("/tracks/search", headers=headers)
        assert r.status_code == 200
        titles = [t["title"] for t in r.json()["items"]]
        assert "Test Track" in titles

    def test_search_by_query_match(self, client, sample_track):
        headers = _register_and_login(client)
        r = client.get("/tracks/search?q=Test", headers=headers)
        assert r.status_code == 200
        assert r.json()["total"] >= 1

    def test_search_by_query_no_match(self, client, sample_track):
        headers = _register_and_login(client)
        r = client.get("/tracks/search?q=ZZZZZZZNOTEXIST", headers=headers)
        assert r.status_code == 200
        assert r.json()["total"] == 0

    def test_search_filter_audio(self, client, sample_track, sample_video):
        headers = _register_and_login(client)
        r = client.get("/tracks/search?media_type=audio", headers=headers)
        assert r.status_code == 200
        for item in r.json()["items"]:
            assert item["media_type"] == "audio"

    def test_search_filter_video(self, client, sample_track, sample_video):
        headers = _register_and_login(client)
        r = client.get("/tracks/search?media_type=video", headers=headers)
        assert r.status_code == 200
        for item in r.json()["items"]:
            assert item["media_type"] == "video"

    def test_search_sort_by_title(self, client, sample_track):
        headers = _register_and_login(client)
        r = client.get("/tracks/search?sort_by=title", headers=headers)
        assert r.status_code == 200

    def test_search_sort_by_artist(self, client, sample_track):
        headers = _register_and_login(client)
        r = client.get("/tracks/search?sort_by=artist", headers=headers)
        assert r.status_code == 200

    def test_search_sort_by_recent(self, client, sample_track):
        headers = _register_and_login(client)
        r = client.get("/tracks/search?sort_by=recent", headers=headers)
        assert r.status_code == 200

    def test_search_invalid_sort_returns_422(self, client, sample_track):
        headers = _register_and_login(client)
        r = client.get("/tracks/search?sort_by=invalid", headers=headers)
        assert r.status_code == 422

    def test_search_pagination_skip(self, client, sample_track, sample_video):
        headers = _register_and_login(client)
        r_all = client.get("/tracks/search?skip=0&limit=10", headers=headers)
        r_skip = client.get("/tracks/search?skip=1&limit=10", headers=headers)
        assert r_all.status_code == 200
        assert r_skip.status_code == 200
        assert len(r_skip.json()["items"]) == len(r_all.json()["items"]) - 1

    def test_search_pagination_limit(self, client, sample_track, sample_video):
        headers = _register_and_login(client)
        r = client.get("/tracks/search?limit=1", headers=headers)
        assert r.status_code == 200
        assert len(r.json()["items"]) == 1

    def test_search_unauthenticated_returns_403(self, client, sample_track):
        r = client.get("/tracks/search")
        assert r.status_code == 403


# ---------------------------------------------------------------------------
# GET /tracks/{track_id}
# ---------------------------------------------------------------------------

class TestGetTrack:
    def test_get_existing_track(self, client, sample_track):
        headers = _register_and_login(client)
        r = client.get(f"/tracks/{sample_track.id}", headers=headers)
        assert r.status_code == 200
        data = r.json()
        assert data["id"] == sample_track.id
        assert data["title"] == "Test Track"
        assert data["media_type"] == "audio"

    def test_get_track_includes_artist(self, client, sample_track):
        headers = _register_and_login(client)
        r = client.get(f"/tracks/{sample_track.id}", headers=headers)
        assert r.status_code == 200
        assert r.json()["artist"]["name"] == "Test Artist"

    def test_get_track_not_found(self, client):
        headers = _register_and_login(client)
        r = client.get("/tracks/99999", headers=headers)
        assert r.status_code == 404
        assert r.json()["detail"] == "Track not found"

    def test_get_track_unauthenticated(self, client, sample_track):
        r = client.get(f"/tracks/{sample_track.id}")
        assert r.status_code == 403


# ---------------------------------------------------------------------------
# POST /tracks/{track_id}/play
# ---------------------------------------------------------------------------

class TestRecordPlay:
    def test_record_play_creates_activity(self, client, sample_track):
        headers = _register_and_login(client)
        r = client.post(f"/tracks/{sample_track.id}/play", headers=headers)
        assert r.status_code == 200
        assert r.json()["play_count"] == 1

    def test_record_play_increments_on_repeat(self, client, sample_track):
        headers = _register_and_login(client)
        client.post(f"/tracks/{sample_track.id}/play", headers=headers)
        r = client.post(f"/tracks/{sample_track.id}/play", headers=headers)
        assert r.status_code == 200
        assert r.json()["play_count"] == 2

    def test_record_play_track_not_found(self, client):
        headers = _register_and_login(client)
        r = client.post("/tracks/99999/play", headers=headers)
        assert r.status_code == 404

    def test_record_play_unauthenticated(self, client, sample_track):
        r = client.post(f"/tracks/{sample_track.id}/play")
        assert r.status_code == 403


# ---------------------------------------------------------------------------
# DELETE /tracks/{track_id}
# ---------------------------------------------------------------------------

class TestDeleteTrack:
    def test_delete_track_success(self, client, sample_track):
        headers = _register_and_login(client)
        r = client.delete(f"/tracks/{sample_track.id}", headers=headers)
        assert r.status_code == 200
        assert r.json()["id"] == sample_track.id
        assert "deleted" in r.json()["message"].lower()

    def test_delete_track_removes_from_db(self, client, sample_track):
        headers = _register_and_login(client)
        client.delete(f"/tracks/{sample_track.id}", headers=headers)
        r = client.get(f"/tracks/{sample_track.id}", headers=headers)
        assert r.status_code == 404

    def test_delete_track_not_found(self, client):
        headers = _register_and_login(client)
        r = client.delete("/tracks/99999", headers=headers)
        assert r.status_code == 404

    def test_delete_track_skip_file_deletion(self, client, sample_track):
        headers = _register_and_login(client)
        r = client.delete(
            f"/tracks/{sample_track.id}?delete_file=false", headers=headers
        )
        assert r.status_code == 200

    def test_delete_track_unauthenticated(self, client, sample_track):
        r = client.delete(f"/tracks/{sample_track.id}")
        assert r.status_code == 403


# ---------------------------------------------------------------------------
# GET /tracks/stats/overview  (now correctly ordered before /{track_id})
# ---------------------------------------------------------------------------

class TestTrackStats:
    def test_stats_overview_structure(self, client, sample_track, sample_video):
        headers = _register_and_login(client)
        r = client.get("/tracks/stats/overview", headers=headers)
        assert r.status_code == 200
        data = r.json()
        assert "audio" in data
        assert "video" in data
        assert "count" in data["audio"]
        assert "total_seconds" in data["audio"]
        assert "total_hours" in data["audio"]

    def test_stats_overview_counts(self, client, sample_track, sample_video):
        headers = _register_and_login(client)
        r = client.get("/tracks/stats/overview", headers=headers)
        data = r.json()
        assert data["audio"]["count"] >= 1
        assert data["video"]["count"] >= 1

    def test_stats_videos_structure(self, client, sample_video):
        headers = _register_and_login(client)
        r = client.get("/tracks/stats/videos", headers=headers)
        assert r.status_code == 200
        data = r.json()
        assert "count" in data
        assert "total_hours" in data
        assert data["count"] >= 1

    def test_stats_audio_structure(self, client, sample_track):
        headers = _register_and_login(client)
        r = client.get("/tracks/stats/audio", headers=headers)
        assert r.status_code == 200
        data = r.json()
        assert "count" in data
        assert "total_hours" in data
        assert data["count"] >= 1

    def test_stats_unauthenticated(self, client):
        r = client.get("/tracks/stats/overview")
        assert r.status_code == 403
