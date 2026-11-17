import pytest


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _register_and_login(client, username="chanuser", email="chan@example.com"):
    client.post("/auth/register", json={
        "username": username, "email": email, "password": "pass1234"
    })
    r = client.post("/auth/login", data={"username": username, "password": "pass1234"})
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


# ---------------------------------------------------------------------------
# GET /channels
# ---------------------------------------------------------------------------

class TestListChannels:
    def test_list_returns_paginated_structure(self, client, sample_channel):
        headers = _register_and_login(client)
        r = client.get("/channels", headers=headers)
        assert r.status_code == 200
        data = r.json()
        assert "items" in data
        assert "total" in data
        assert "skip" in data
        assert "limit" in data
        assert "has_more" in data

    def test_list_includes_seeded_channel(self, client, sample_channel):
        headers = _register_and_login(client)
        r = client.get("/channels", headers=headers)
        assert r.status_code == 200
        names = [c["name"] for c in r.json()["items"]]
        assert "Test Channel" in names

    def test_list_channel_response_has_counts(self, client, sample_channel):
        headers = _register_and_login(client)
        r = client.get("/channels", headers=headers)
        item = r.json()["items"][0]
        assert "subscriber_count" in item
        assert "track_count" in item
        assert "is_subscribed" in item

    def test_list_filter_by_channel_type_music(self, client, sample_channel):
        headers = _register_and_login(client)
        r = client.get("/channels?channel_type=music", headers=headers)
        assert r.status_code == 200
        for item in r.json()["items"]:
            assert item["channel_type"] == "music"

    def test_list_filter_by_channel_type_video(self, client, sample_channel):
        headers = _register_and_login(client)
        r = client.get("/channels?channel_type=video", headers=headers)
        assert r.status_code == 200
        assert r.json()["total"] == 0

    def test_list_sort_by_name(self, client, sample_channel):
        headers = _register_and_login(client)
        r = client.get("/channels?sort_by=name", headers=headers)
        assert r.status_code == 200

    def test_list_sort_by_track_count(self, client, sample_channel):
        headers = _register_and_login(client)
        r = client.get("/channels?sort_by=track_count", headers=headers)
        assert r.status_code == 200

    def test_list_invalid_sort_returns_422(self, client, sample_channel):
        headers = _register_and_login(client)
        r = client.get("/channels?sort_by=invalid", headers=headers)
        assert r.status_code == 422

    def test_list_pagination(self, client, db_session):
        from app.models import Channel
        from datetime import datetime
        for i in range(3):
            db_session.add(Channel(name=f"Chan{i}", channel_type="music", created_at=datetime.utcnow()))
        db_session.commit()

        headers = _register_and_login(client)
        r_all = client.get("/channels?limit=10", headers=headers)
        r_one = client.get("/channels?limit=1", headers=headers)
        assert len(r_one.json()["items"]) == 1
        assert r_all.json()["total"] == 3

    def test_list_unauthenticated_returns_403(self, client, sample_channel):
        r = client.get("/channels")
        assert r.status_code == 403


# ---------------------------------------------------------------------------
# POST /channels  (create)
# ---------------------------------------------------------------------------

class TestCreateChannel:
    def test_create_channel_success(self, client):
        headers = _register_and_login(client)
        r = client.post("/channels", json={
            "name": "New Channel",
            "description": "Hello",
            "channel_type": "music",
        }, headers=headers)
        assert r.status_code == 200
        data = r.json()
        assert data["name"] == "New Channel"
        assert data["subscriber_count"] == 0
        assert data["track_count"] == 0

    def test_create_channel_duplicate_name(self, client):
        headers = _register_and_login(client)
        client.post("/channels", json={"name": "Dupe", "channel_type": "music"}, headers=headers)
        r = client.post("/channels", json={"name": "Dupe", "channel_type": "music"}, headers=headers)
        assert r.status_code == 400
        assert "already exists" in r.json()["detail"].lower()

    def test_create_channel_unauthenticated(self, client):
        r = client.post("/channels", json={"name": "X", "channel_type": "music"})
        assert r.status_code == 403


# ---------------------------------------------------------------------------
# GET /channels/{channel_id}
# ---------------------------------------------------------------------------

class TestGetChannel:
    def test_get_channel_success(self, client, sample_channel):
        headers = _register_and_login(client)
        r = client.get(f"/channels/{sample_channel.id}", headers=headers)
        assert r.status_code == 200
        assert r.json()["id"] == sample_channel.id
        assert r.json()["name"] == "Test Channel"

    def test_get_channel_not_found(self, client):
        headers = _register_and_login(client)
        r = client.get("/channels/99999", headers=headers)
        assert r.status_code == 404
        assert r.json()["detail"] == "Channel not found"

    def test_get_channel_unauthenticated(self, client, sample_channel):
        r = client.get(f"/channels/{sample_channel.id}")
        assert r.status_code == 403


# ---------------------------------------------------------------------------
# POST /channels/{channel_id}/subscribe  &  DELETE …/subscribe
# ---------------------------------------------------------------------------

class TestSubscription:
    def test_subscribe_success(self, client, sample_channel):
        headers = _register_and_login(client)
        r = client.post(f"/channels/{sample_channel.id}/subscribe", headers=headers)
        assert r.status_code == 200
        assert "subscribed" in r.json()["message"].lower()

    def test_subscribe_channel_not_found(self, client):
        headers = _register_and_login(client)
        r = client.post("/channels/99999/subscribe", headers=headers)
        assert r.status_code == 404

    def test_subscribe_duplicate_raises_400(self, client, sample_channel):
        headers = _register_and_login(client)
        client.post(f"/channels/{sample_channel.id}/subscribe", headers=headers)
        r = client.post(f"/channels/{sample_channel.id}/subscribe", headers=headers)
        assert r.status_code == 400
        assert "already subscribed" in r.json()["detail"].lower()

    def test_unsubscribe_success(self, client, sample_channel):
        headers = _register_and_login(client)
        client.post(f"/channels/{sample_channel.id}/subscribe", headers=headers)
        r = client.delete(f"/channels/{sample_channel.id}/subscribe", headers=headers)
        assert r.status_code == 200
        assert "unsubscribed" in r.json()["message"].lower()

    def test_unsubscribe_not_subscribed_raises_404(self, client, sample_channel):
        headers = _register_and_login(client)
        r = client.delete(f"/channels/{sample_channel.id}/subscribe", headers=headers)
        assert r.status_code == 404

    def test_subscribe_reflects_in_channel_list(self, client, sample_channel):
        headers = _register_and_login(client)
        client.post(f"/channels/{sample_channel.id}/subscribe", headers=headers)
        r = client.get("/channels", headers=headers)
        item = next(c for c in r.json()["items"] if c["id"] == sample_channel.id)
        assert item["is_subscribed"] is True
        assert item["subscriber_count"] == 1


# ---------------------------------------------------------------------------
# GET /channels/subscribed/list  (now correctly before /{channel_id})
# ---------------------------------------------------------------------------

class TestSubscribedList:
    def test_subscribed_list_empty_initially(self, client, sample_channel):
        headers = _register_and_login(client)
        r = client.get("/channels/subscribed/list", headers=headers)
        assert r.status_code == 200
        assert r.json() == []

    def test_subscribed_list_after_subscribing(self, client, sample_channel):
        headers = _register_and_login(client)
        client.post(f"/channels/{sample_channel.id}/subscribe", headers=headers)
        r = client.get("/channels/subscribed/list", headers=headers)
        assert r.status_code == 200
        assert len(r.json()) == 1
        assert r.json()[0]["id"] == sample_channel.id

    def test_subscribed_list_unauthenticated(self, client):
        r = client.get("/channels/subscribed/list")
        assert r.status_code == 403


# ---------------------------------------------------------------------------
# GET /channels/{channel_id}/tracks
# ---------------------------------------------------------------------------

class TestChannelTracks:
    def test_channel_tracks_empty(self, client, sample_channel):
        headers = _register_and_login(client)
        r = client.get(f"/channels/{sample_channel.id}/tracks", headers=headers)
        assert r.status_code == 200
        assert r.json()["total"] == 0

    def test_channel_tracks_returns_seeded_track(self, client, sample_channel_track, sample_channel):
        headers = _register_and_login(client)
        r = client.get(f"/channels/{sample_channel.id}/tracks", headers=headers)
        assert r.status_code == 200
        assert r.json()["total"] == 1
        assert r.json()["items"][0]["title"] == "Channel Track"

    def test_channel_tracks_channel_not_found(self, client):
        headers = _register_and_login(client)
        r = client.get("/channels/99999/tracks", headers=headers)
        assert r.status_code == 404


# ---------------------------------------------------------------------------
# GET /channels/stats/library  (now correctly before /{channel_id})
# ---------------------------------------------------------------------------

class TestLibraryStats:
    def test_library_stats_structure(self, client, sample_track, sample_channel):
        headers = _register_and_login(client)
        r = client.get("/channels/stats/library", headers=headers)
        assert r.status_code == 200
        data = r.json()
        assert "audio" in data
        assert "video" in data
        assert "channels" in data
        assert "count" in data["audio"]
        assert "hours" in data["audio"]

    def test_library_stats_unauthenticated(self, client):
        r = client.get("/channels/stats/library")
        assert r.status_code == 403
