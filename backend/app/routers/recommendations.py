"""
Content-based recommendation engine driven by implicit play history.

Algorithm:
  1. Identify the user's top artists and channels by total play count.
  2. Build one candidate pool per top artist/channel (tracks not yet "worn
     out") and round-robin interleave across those pools, so a single
     artist/channel that happens to have the most recently added or played
     content can't dominate every recommendation slot.
  3. Reserve a small slice of the result for "discovery" tracks outside the
     user's top affinities, so the feed doesn't feel like a rerun of the same
     one or two channels.
  4. For new users (no history) fall back to the most recently added tracks.
"""

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import func, desc
from typing import Any, Optional

from ..database import get_db
from ..models import Track, Channel, Subscription, UserActivity, User
from ..models import TRACK_VISIBLE
from ..schemas import TrackResponse, ChannelResponse
from ..auth import get_current_user
from .channels import _bulk_counts, _build_channel_response

router = APIRouter(prefix="/recommendations", tags=["recommendations"])

TOP_ARTISTS = 5
TOP_CHANNELS = 3
PLAYED_THRESHOLD = 3   # treat a track as "known" after 3 plays
DISCOVERY_RATIO = 0.2  # fraction of each recommendation batch reserved for non-affinity discovery


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _top_artist_ids(db: Session, user_id: int) -> list[int]:
    rows = (
        db.query(Track.artist_id, func.sum(UserActivity.play_count).label("total"))
        .join(UserActivity, UserActivity.track_id == Track.id)
        .filter(UserActivity.user_id == user_id)
        .group_by(Track.artist_id)
        .order_by(desc("total"))
        .limit(TOP_ARTISTS)
        .all()
    )
    return [r[0] for r in rows if r[0] is not None]


def _top_channel_ids(db: Session, user_id: int) -> list[int]:
    rows = (
        db.query(Track.channel_id, func.sum(UserActivity.play_count).label("total"))
        .join(UserActivity, UserActivity.track_id == Track.id)
        .filter(UserActivity.user_id == user_id, Track.channel_id.isnot(None))
        .group_by(Track.channel_id)
        .order_by(desc("total"))
        .limit(TOP_CHANNELS)
        .all()
    )
    return [r[0] for r in rows if r[0] is not None]


def _over_threshold_track_ids(db: Session, user_id: int) -> set[int]:
    """Track IDs the user has played >= PLAYED_THRESHOLD times (already familiar)."""
    rows = (
        db.query(UserActivity.track_id)
        .filter(
            UserActivity.user_id == user_id,
            UserActivity.play_count >= PLAYED_THRESHOLD,
        )
        .all()
    )
    return {r[0] for r in rows}


def _recently_played_track_ids(db: Session, user_id: int, limit: int) -> list[int]:
    """Distinct track IDs ordered by most-recently played."""
    rows = (
        db.query(UserActivity.track_id)
        .filter(UserActivity.user_id == user_id)
        .order_by(UserActivity.last_played_at.desc())
        .limit(limit)
        .all()
    )
    return [r[0] for r in rows]


def _fetch_tracks(db: Session, track_ids: list[int]) -> list[Track]:
    if not track_ids:
        return []
    tracks = (
        db.query(Track)
        .options(joinedload(Track.artist), joinedload(Track.album))
        .filter(Track.id.in_(track_ids), TRACK_VISIBLE)
        .all()
    )
    id_order = {tid: i for i, tid in enumerate(track_ids)}
    return sorted(tracks, key=lambda t: id_order.get(t.id, 9999))


def _interleave(groups: list[list[Track]]) -> list[Track]:
    """Round-robin interleave several lists, e.g. [[a1,a2,a3],[b1,b2]] -> [a1,b1,a2,b2,a3]."""
    result: list[Track] = []
    max_len = max((len(g) for g in groups), default=0)
    for i in range(max_len):
        for group in groups:
            if i < len(group):
                result.append(group[i])
    return result


def _diversified_track_query(
    db: Session,
    media_type: Optional[str],
    artist_ids: list[int],
    channel_ids: list[int],
    worn_out: set[int],
    limit: int,
    discovery_ratio: float = DISCOVERY_RATIO,
) -> list[Track]:
    """
    Build a personalised-but-diverse list of tracks.

    A naive "match top artists/channels, ORDER BY created_at DESC, LIMIT N"
    lets whichever artist/channel had the most recent activity (e.g. the
    channel you just imported or watched) fill every slot. Instead, this
    fetches one candidate pool per top artist/channel and round-robins
    across them, then blends in a slice of discovery tracks from outside
    the user's top affinities.
    """
    def _base_query():
        q = db.query(Track).options(joinedload(Track.artist), joinedload(Track.album)).filter(TRACK_VISIBLE)
        if media_type:
            q = q.filter(Track.media_type == media_type)
        if worn_out:
            q = q.filter(Track.id.notin_(worn_out))
        return q

    if not artist_ids and not channel_ids:
        return _base_query().order_by(Track.created_at.desc()).limit(limit).all()

    per_group_fetch = max(limit, 10)
    seen_ids: set[int] = set()
    groups: list[list[Track]] = []

    for aid in artist_ids:
        group = (
            _base_query()
            .filter(Track.artist_id == aid)
            .order_by(Track.created_at.desc())
            .limit(per_group_fetch)
            .all()
        )
        group = [t for t in group if t.id not in seen_ids]
        seen_ids.update(t.id for t in group)
        if group:
            groups.append(group)

    for cid in channel_ids:
        group = (
            _base_query()
            .filter(Track.channel_id == cid)
            .order_by(Track.created_at.desc())
            .limit(per_group_fetch)
            .all()
        )
        group = [t for t in group if t.id not in seen_ids]
        seen_ids.update(t.id for t in group)
        if group:
            groups.append(group)

    personalised = _interleave(groups)

    discovery_slots = max(1, int(limit * discovery_ratio)) if personalised else limit
    if len(personalised) > max(0, limit - discovery_slots):
        personalised = personalised[: max(0, limit - discovery_slots)]

    remaining = limit - len(personalised)
    if remaining > 0:
        discovery_q = _base_query()
        if seen_ids:
            discovery_q = discovery_q.filter(Track.id.notin_(seen_ids))
        discovery = discovery_q.order_by(Track.created_at.desc()).limit(remaining).all()
        personalised.extend(discovery)

    return personalised[:limit]


# ---------------------------------------------------------------------------
# Endpoints
# ---------------------------------------------------------------------------

@router.get("/tracks", response_model=list[TrackResponse])
def recommended_tracks(
    limit: int = Query(20, ge=1, le=50),
    media_type: str = Query(None, regex="^(audio|video)$"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Personalised track recommendations.
    Falls back to most recent tracks when the user has no play history.
    """
    artist_ids = _top_artist_ids(db, current_user.id)
    channel_ids = _top_channel_ids(db, current_user.id)
    worn_out = _over_threshold_track_ids(db, current_user.id)

    return _diversified_track_query(db, media_type, artist_ids, channel_ids, worn_out, limit)


@router.get("/channels", response_model=list[ChannelResponse])
def recommended_channels(
    limit: int = Query(12, ge=1, le=30),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Channels the user is not yet subscribed to but has played tracks from,
    ordered by play volume.  Falls back to most recently created channels.
    """
    subscribed_ids = {
        row[0] for row in
        db.query(Subscription.channel_id)
        .filter(Subscription.user_id == current_user.id)
        .all()
    }

    played_channel_rows = (
        db.query(Track.channel_id, func.sum(UserActivity.play_count).label("total"))
        .join(UserActivity, UserActivity.track_id == Track.id)
        .filter(
            UserActivity.user_id == current_user.id,
            Track.channel_id.isnot(None),
        )
        .group_by(Track.channel_id)
        .order_by(desc("total"))
        .all()
    )

    candidate_ids = [
        row[0] for row in played_channel_rows
        if row[0] not in subscribed_ids
    ][:limit]

    if not candidate_ids:
        # Cold-start: newest channels the user hasn't subscribed to
        q = db.query(Channel)
        if subscribed_ids:
            q = q.filter(Channel.id.notin_(subscribed_ids))
        channels = q.order_by(Channel.created_at.desc()).limit(limit).all()
        channel_ids = [c.id for c in channels]
        sub_counts, track_counts, covers = _bulk_counts(db, channel_ids)
        return [
            _build_channel_response(c, sub_counts, track_counts, subscribed_ids, covers)
            for c in channels
        ]

    channels = db.query(Channel).filter(Channel.id.in_(candidate_ids)).all()
    id_order = {cid: i for i, cid in enumerate(candidate_ids)}
    channels.sort(key=lambda c: id_order.get(c.id, 9999))

    sub_counts, track_counts, covers = _bulk_counts(db, candidate_ids)
    return [
        _build_channel_response(c, sub_counts, track_counts, subscribed_ids, covers)
        for c in channels
    ]


@router.get("/homepage", response_model=dict[str, Any])
def homepage(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Single endpoint that powers the personalised homepage.

    Returns:
      - continue_listening  : last 6 distinct played tracks (in play order)
      - recommended_tracks  : personalised audio tracks (20)
      - recommended_videos  : personalised video tracks (6)
      - recommended_channels: channels to discover (8)
      - subscribed_new      : recent tracks from subscribed channels (12)
      - stats               : library stats
    """
    # --- continue listening ---
    recent_ids = _recently_played_track_ids(db, current_user.id, 6)
    continue_listening = _fetch_tracks(db, recent_ids)

    # --- recommended tracks (audio) ---
    artist_ids = _top_artist_ids(db, current_user.id)
    channel_ids_for_audio = _top_channel_ids(db, current_user.id)
    worn_out = _over_threshold_track_ids(db, current_user.id)

    def _reco_query(media: str, lim: int):
        return _diversified_track_query(db, media, artist_ids, channel_ids_for_audio, worn_out, lim)

    recommended_tracks = _reco_query("audio", 20)
    recommended_videos = _reco_query("video", 6)

    # --- subscribed channels new tracks ---
    subscribed_ids = {
        row[0] for row in
        db.query(Subscription.channel_id)
        .filter(Subscription.user_id == current_user.id)
        .all()
    }
    subscribed_new: list[Track] = []
    if subscribed_ids:
        subscribed_new = (
            db.query(Track)
            .options(joinedload(Track.artist), joinedload(Track.album))
            .filter(Track.channel_id.in_(subscribed_ids), TRACK_VISIBLE)
            .order_by(Track.created_at.desc())
            .limit(12)
            .all()
        )

    # --- recommended channels ---
    rec_channels_response = recommended_channels(limit=8, db=db, current_user=current_user)

    # --- stats ---
    from sqlalchemy import func as sqlfunc
    audio_count = db.query(Track).filter(Track.media_type == "audio").count()
    video_count = db.query(Track).filter(Track.media_type == "video", TRACK_VISIBLE).count()
    audio_secs = db.query(sqlfunc.sum(Track.duration)).filter(
        Track.media_type == "audio", Track.duration.isnot(None)
    ).scalar() or 0
    video_secs = db.query(sqlfunc.sum(Track.duration)).filter(
        Track.media_type == "video", TRACK_VISIBLE, Track.duration.isnot(None)
    ).scalar() or 0
    music_channels = db.query(Channel).filter(Channel.channel_type == "music").count()
    video_channels = db.query(Channel).filter(Channel.channel_type == "video").count()

    def _serialize_tracks(tracks: list) -> list:
        return [TrackResponse.model_validate(t).model_dump() for t in tracks]

    return {
        "continue_listening": _serialize_tracks(continue_listening),
        "recommended_tracks": _serialize_tracks(recommended_tracks),
        "recommended_videos": _serialize_tracks(recommended_videos),
        "recommended_channels": [c.model_dump() for c in rec_channels_response],
        "subscribed_new": _serialize_tracks(subscribed_new),
        "stats": {
            "audio": {"count": audio_count, "hours": round(audio_secs / 3600, 1)},
            "video": {"count": video_count, "hours": round(video_secs / 3600, 1)},
            "channels": {"music": music_channels, "video": video_channels},
        },
    }
