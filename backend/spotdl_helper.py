"""Thin wrapper around spotDL's library, run with spotDL's own venv python
(/opt/spotdl/bin/python), never imported by the app.

Why not the `spotdl save` / `spotdl url` CLI: after listing a playlist the CLI
re-fetches every song (track + artist + album = 3 Spotify API calls per song).
spotDL's shared API key is rate-limited, and spotipy then silently sleeps for
the Retry-After time (minutes to hours), so big playlists hang. The playlist
listing already carries everything Xandfy uses, so we stop there.

Usage:
  spotdl_helper.py list  <spotify url> [--client-id X --client-secret Y]
      -> JSON list of songs on stdout
  spotdl_helper.py match [--client-id X --client-secret Y]   (song JSON on stdin)
      -> one JSON line {"url": best YouTube Music / YouTube URL or null,
                        "song": the song with album/cover/ISRC filled in}

Speed: with spotDL's built-in key the Spotify client is the free web-player
one, ~6 s per request, so the per-song details are fetched in `match`, which
runs in parallel with the downloads, not up front.
"""
import json
import logging
import sys


def init_client(extra):
    from spotdl.utils.arguments import parse_arguments
    from spotdl.utils.config import create_settings
    from spotdl.utils.spotify import SpotifyClient

    # Build settings exactly like the CLI does (config file, defaults, keys)
    sys.argv = ["spotdl", "save", "x", "--save-file", "-", *extra]
    spotify_settings, _, _ = create_settings(parse_arguments())
    # Fail instead of sleeping on a 429 for hours
    spotify_settings["max_retries"] = 1
    SpotifyClient.init(**spotify_settings)


def cmd_list(url, extra):
    from spotdl.utils.search import get_simple_songs

    init_client(extra)
    songs = [s.json for s in get_simple_songs([url])]
    json.dump(songs, sys.stdout, ensure_ascii=False)


def enrich(s):
    """Playlist listings lack album/cover/ISRC: one track lookup fills them."""
    from spotdl.utils.spotify import SpotifyClient

    if not s.get("song_id") or (s.get("album_name") and s.get("cover_url") and s.get("isrc")):
        return
    try:
        t = SpotifyClient().track(s["song_id"])
    except Exception as e:  # rate limited / blocked: keep the basic data
        logging.warning("track details unavailable: %s", e)
        return
    if not t:
        return
    album = t.get("album") or {}
    images = sorted(album.get("images") or [], key=lambda im: im.get("width") or 0, reverse=True)
    cover = images[0]["url"] if images else None
    if cover:
        # i.scdn.co size codes: 00001e02 = 300 px, 0000b273 = 640 px
        cover = cover.replace("ab67616d00001e02", "ab67616d0000b273")
    s["album_name"] = s.get("album_name") or album.get("name")
    s["album_id"] = s.get("album_id") or album.get("id")
    s["album_artist"] = s.get("album_artist") or ((album.get("artists") or [{}])[0].get("name"))
    s["cover_url"] = s.get("cover_url") or cover
    rd = album.get("release_date")
    if rd:
        s["date"] = s.get("date") or rd
        s["year"] = s.get("year") or int(rd[:4])
    s["track_number"] = s.get("track_number") or t.get("track_number")
    s["tracks_count"] = s.get("tracks_count") or album.get("total_tracks")
    s["disc_number"] = s.get("disc_number") or t.get("disc_number")
    s["isrc"] = s.get("isrc") or (t.get("external_ids") or {}).get("isrc")
    s["duration"] = s.get("duration") or round((t.get("duration_ms") or 0) / 1000)


def cmd_match(extra):
    from spotdl.types.song import Song
    from spotdl.providers.audio import YouTubeMusic, YouTube

    data = json.load(sys.stdin)
    try:
        init_client(extra)
        enrich(data)
    except Exception as e:
        logging.warning("spotify client unavailable: %s", e)
    song = Song.from_missing_data(**data)
    url = None
    for provider in (YouTubeMusic, YouTube):
        try:
            url = provider().search(song)
        except Exception as e:  # provider down / blocked: try the next one
            logging.warning("%s failed: %s", provider.__name__, e)
            continue
        if url:
            break
    print(json.dumps({"url": url, "song": data}, ensure_ascii=False))


def main():
    logging.basicConfig(level=logging.WARNING, stream=sys.stderr)
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    mode, rest = sys.argv[1], sys.argv[2:]
    if mode == "list":
        cmd_list(rest[0], rest[1:])
    elif mode == "match":
        cmd_match(rest)
    else:
        sys.exit(__doc__)


if __name__ == "__main__":
    main()
