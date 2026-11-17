from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import func
from typing import List
from ..database import get_db
from ..models import Channel, Subscription, Track, User
from ..models import TRACK_VISIBLE
from ..schemas import (
    ChannelCreate,
    ChannelResponse,
    SubscriptionResponse,
    TrackResponse,
    PaginatedResponse
)
from ..auth import get_current_user

router = APIRouter(prefix="/channels", tags=["channels"])


def _bulk_counts(db: Session, channel_ids: list[int]) -> tuple[dict, dict, dict]:
    """Return (subscriber_counts, track_counts, cover_track_ids) keyed by
    channel_id. The cover is the newest track of the channel that has a
    thumbnail (served by /tracks/{id}/thumbnail)."""
    if not channel_ids:
        return {}, {}, {}
    sub_counts = dict(
        db.query(Subscription.channel_id, func.count(Subscription.id))
        .filter(Subscription.channel_id.in_(channel_ids))
        .group_by(Subscription.channel_id)
        .all()
    )
    track_counts = dict(
        db.query(Track.channel_id, func.count(Track.id))
        .filter(Track.channel_id.in_(channel_ids), TRACK_VISIBLE)
        .group_by(Track.channel_id)
        .all()
    )
    covers = dict(
        db.query(Track.channel_id, func.max(Track.id))
        .filter(Track.channel_id.in_(channel_ids), Track.thumbnail_path.isnot(None), Track.thumbnail_path != "")
        .group_by(Track.channel_id)
        .all()
    )
    return sub_counts, track_counts, covers


def _build_channel_response(channel, sub_counts, track_counts, subscribed_ids, covers=None):
    return ChannelResponse(
        id=channel.id,
        name=channel.name,
        description=channel.description,
        thumbnail_path=channel.thumbnail_path,
        owner_id=channel.owner_id,
        channel_type=channel.channel_type,
        created_at=channel.created_at,
        subscriber_count=sub_counts.get(channel.id, 0),
        track_count=track_counts.get(channel.id, 0),
        is_subscribed=channel.id in subscribed_ids,
        cover_track_id=(covers or {}).get(channel.id),
    )


@router.get("", response_model=PaginatedResponse[ChannelResponse])
def get_channels(
    skip: int = 0,
    limit: int = 50,
    channel_type: str = None,
    sort_by: str = Query("created_at", regex="^(name|track_count|created_at)$"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get all channels with pagination and optional sorting."""
    query = db.query(Channel)
    if channel_type:
        query = query.filter(Channel.channel_type == channel_type)

    total = query.count()
    channels = query.offset(skip).limit(limit).all()

    channel_ids = [c.id for c in channels]
    sub_counts, track_counts, covers = _bulk_counts(db, channel_ids)

    subscribed_ids = {
        row[0] for row in db.query(Subscription.channel_id)
        .filter(Subscription.user_id == current_user.id)
        .all()
    }

    channel_responses = [
        _build_channel_response(c, sub_counts, track_counts, subscribed_ids, covers)
        for c in channels
    ]

    # Sort in Python so the sort works with the enriched data (track_count)
    if sort_by == "name":
        channel_responses.sort(key=lambda c: c.name.lower())
    elif sort_by == "track_count":
        channel_responses.sort(key=lambda c: c.track_count, reverse=True)
    # default (created_at) already sorted by DB insertion order

    return PaginatedResponse(
        items=channel_responses,
        total=total,
        skip=skip,
        limit=limit,
        has_more=(skip + limit) < total
    )


@router.get("/subscribed/list", response_model=List[ChannelResponse])
def get_subscribed_channels(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get all channels the current user is subscribed to."""
    channel_ids = [
        row[0] for row in
        db.query(Subscription.channel_id)
        .filter(Subscription.user_id == current_user.id)
        .all()
    ]
    if not channel_ids:
        return []

    channels = db.query(Channel).filter(Channel.id.in_(channel_ids)).all()
    sub_counts, track_counts, covers = _bulk_counts(db, channel_ids)
    subscribed_ids = set(channel_ids)

    return [
        _build_channel_response(c, sub_counts, track_counts, subscribed_ids, covers)
        for c in channels
    ]


@router.get("/stats/library", response_model=dict)
def get_library_stats(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get library statistics."""
    audio_duration = db.query(func.sum(Track.duration)).filter(
        Track.media_type == "audio", Track.duration.isnot(None)
    ).scalar() or 0
    video_duration = db.query(func.sum(Track.duration)).filter(
        Track.media_type == "video", TRACK_VISIBLE, Track.duration.isnot(None)
    ).scalar() or 0

    return {
        "audio": {
            "hours": round(audio_duration / 3600, 1),
            "count": db.query(Track).filter(Track.media_type == "audio").count()
        },
        "video": {
            "hours": round(video_duration / 3600, 1),
            "count": db.query(Track).filter(Track.media_type == "video", TRACK_VISIBLE).count()
        },
        "channels": {
            "music": db.query(Channel).filter(Channel.channel_type == "music").count(),
            "video": db.query(Channel).filter(Channel.channel_type == "video").count()
        }
    }


@router.get("/{channel_id}", response_model=ChannelResponse)
def get_channel(
    channel_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get channel by ID."""
    channel = db.query(Channel).filter(Channel.id == channel_id).first()
    if not channel:
        raise HTTPException(status_code=404, detail="Channel not found")

    sub_counts, track_counts, covers = _bulk_counts(db, [channel_id])
    subscribed = db.query(Subscription).filter(
        Subscription.user_id == current_user.id,
        Subscription.channel_id == channel_id
    ).first() is not None

    return _build_channel_response(channel, sub_counts, track_counts, {channel_id} if subscribed else set(), covers)


@router.post("", response_model=ChannelResponse)
def create_channel(
    channel: ChannelCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Create a new channel."""
    existing = db.query(Channel).filter(Channel.name == channel.name).first()
    if existing:
        raise HTTPException(status_code=400, detail="Channel name already exists")

    new_channel = Channel(
        name=channel.name,
        description=channel.description,
        channel_type=channel.channel_type,
        owner_id=current_user.id
    )
    db.add(new_channel)
    db.commit()
    db.refresh(new_channel)

    return ChannelResponse(
        id=new_channel.id,
        name=new_channel.name,
        description=new_channel.description,
        thumbnail_path=new_channel.thumbnail_path,
        owner_id=new_channel.owner_id,
        channel_type=new_channel.channel_type,
        created_at=new_channel.created_at,
        subscriber_count=0,
        track_count=0,
        is_subscribed=False
    )


@router.post("/{channel_id}/subscribe", response_model=dict)
def subscribe_to_channel(
    channel_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Subscribe to a channel."""
    channel = db.query(Channel).filter(Channel.id == channel_id).first()
    if not channel:
        raise HTTPException(status_code=404, detail="Channel not found")

    existing = db.query(Subscription).filter(
        Subscription.user_id == current_user.id,
        Subscription.channel_id == channel_id
    ).first()
    if existing:
        raise HTTPException(status_code=400, detail="Already subscribed")

    db.add(Subscription(user_id=current_user.id, channel_id=channel_id))
    db.commit()
    return {"message": "Subscribed successfully"}


@router.delete("/{channel_id}/subscribe", response_model=dict)
def unsubscribe_from_channel(
    channel_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Unsubscribe from a channel."""
    subscription = db.query(Subscription).filter(
        Subscription.user_id == current_user.id,
        Subscription.channel_id == channel_id
    ).first()
    if not subscription:
        raise HTTPException(status_code=404, detail="Not subscribed to this channel")

    db.delete(subscription)
    db.commit()
    return {"message": "Unsubscribed successfully"}


@router.get("/{channel_id}/tracks", response_model=PaginatedResponse[TrackResponse])
def get_channel_tracks(
    channel_id: int,
    media_type: str = None,
    skip: int = 0,
    limit: int = 100,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get all tracks from a channel."""
    channel = db.query(Channel).filter(Channel.id == channel_id).first()
    if not channel:
        raise HTTPException(status_code=404, detail="Channel not found")

    query = db.query(Track).options(
        joinedload(Track.artist),
        joinedload(Track.album)
    ).filter(Track.channel_id == channel_id, TRACK_VISIBLE)

    if media_type:
        query = query.filter(Track.media_type == media_type)

    total = query.count()
    tracks = query.order_by(Track.created_at.desc()).offset(skip).limit(limit).all()

    return PaginatedResponse(
        items=tracks,
        total=total,
        skip=skip,
        limit=limit,
        has_more=(skip + limit) < total
    )
