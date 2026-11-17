from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session, joinedload
from typing import List
from ..database import get_db
from ..models import Playlist, PlaylistTrack, Track, User
from ..schemas import (
    PlaylistCreate,
    PlaylistResponse,
    PlaylistUpdate,
    PlaylistWithTracks,
    PlaylistTrackAdd
)
from ..auth import get_current_user

router = APIRouter(prefix="/playlists", tags=["playlists"])


@router.get("", response_model=List[PlaylistResponse])
def get_playlists(
    skip: int = 0,
    limit: int = 50,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    # Get user's personal playlists and public system playlists with pagination
    playlists = db.query(Playlist).filter(
        (Playlist.owner_id == current_user.id) | (Playlist.is_personal == False)
    ).order_by(Playlist.created_at.desc()).offset(skip).limit(limit).all()

    # Track counts and up to 4 cover images per playlist (for the Library mosaic)
    ids = [p.id for p in playlists]
    counts, covers = {}, {}
    if ids:
        from sqlalchemy import func
        counts = dict(
            db.query(PlaylistTrack.playlist_id, func.count(PlaylistTrack.id))
            .filter(PlaylistTrack.playlist_id.in_(ids)).group_by(PlaylistTrack.playlist_id).all()
        )
        rows = (
            db.query(PlaylistTrack.playlist_id, Track.id)
            .join(Track, Track.id == PlaylistTrack.track_id)
            .filter(PlaylistTrack.playlist_id.in_(ids), Track.thumbnail_path.isnot(None), Track.thumbnail_path != "")
            .order_by(PlaylistTrack.playlist_id, PlaylistTrack.order_index)
            .all()
        )
        for pid, tid in rows:
            lst = covers.setdefault(pid, [])
            if len(lst) < 4:
                lst.append(tid)
    return [
        PlaylistResponse(
            id=p.id, name=p.name, owner_id=p.owner_id, is_personal=p.is_personal, created_at=p.created_at,
            track_count=counts.get(p.id, 0), cover_track_ids=covers.get(p.id, []),
        )
        for p in playlists
    ]


@router.post("", response_model=PlaylistResponse, status_code=status.HTTP_201_CREATED)
def create_playlist(
    playlist: PlaylistCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    db_playlist = Playlist(
        name=playlist.name,
        owner_id=current_user.id,
        is_personal=playlist.is_personal
    )
    db.add(db_playlist)
    db.commit()
    db.refresh(db_playlist)
    return db_playlist


@router.get("/{playlist_id}", response_model=PlaylistWithTracks)
def get_playlist(
    playlist_id: int,
    skip: int = 0,
    limit: int = 100,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    playlist = db.query(Playlist).filter(Playlist.id == playlist_id).first()
    if not playlist:
        raise HTTPException(status_code=404, detail="Playlist not found")
    
    # Check if user has access to this playlist
    if playlist.is_personal and playlist.owner_id != current_user.id:
        raise HTTPException(status_code=403, detail="Access denied")
    
    # Get tracks with eager loading + pagination - OPTIMIZED
    playlist_tracks = db.query(PlaylistTrack).options(
        joinedload(PlaylistTrack.track).joinedload(Track.artist),
        joinedload(PlaylistTrack.track).joinedload(Track.album)
    ).filter(
        PlaylistTrack.playlist_id == playlist_id
    ).order_by(PlaylistTrack.order_index).offset(skip).limit(limit).all()
    
    # Hide videos without a thumbnail (see models.TRACK_VISIBLE)
    tracks = [
        pt.track for pt in playlist_tracks
        if pt.track and (pt.track.media_type != "video" or pt.track.thumbnail_path)
    ]
    
    return {
        "id": playlist.id,
        "name": playlist.name,
        "owner_id": playlist.owner_id,
        "is_personal": playlist.is_personal,
        "created_at": playlist.created_at,
        "tracks": tracks
    }


@router.put("/{playlist_id}", response_model=PlaylistResponse)
def update_playlist(
    playlist_id: int,
    playlist_update: PlaylistUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    playlist = db.query(Playlist).filter(Playlist.id == playlist_id).first()
    if not playlist:
        raise HTTPException(status_code=404, detail="Playlist not found")
    
    # Check if user owns this playlist
    if playlist.owner_id != current_user.id:
        raise HTTPException(status_code=403, detail="Access denied")
    
    if playlist_update.name is not None:
        playlist.name = playlist_update.name
    
    db.commit()
    db.refresh(playlist)
    return playlist


@router.delete("/{playlist_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_playlist(
    playlist_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    playlist = db.query(Playlist).filter(Playlist.id == playlist_id).first()
    if not playlist:
        raise HTTPException(status_code=404, detail="Playlist not found")
    
    # Check if user owns this playlist
    if playlist.owner_id != current_user.id:
        raise HTTPException(status_code=403, detail="Access denied")
    
    db.delete(playlist)
    db.commit()
    return None


@router.post("/{playlist_id}/tracks", status_code=status.HTTP_201_CREATED)
def add_track_to_playlist(
    playlist_id: int,
    track_data: PlaylistTrackAdd,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    playlist = db.query(Playlist).filter(Playlist.id == playlist_id).first()
    if not playlist:
        raise HTTPException(status_code=404, detail="Playlist not found")
    
    # Check if user owns this playlist
    if playlist.owner_id != current_user.id:
        raise HTTPException(status_code=403, detail="Access denied")
    
    # Check if track exists
    track = db.query(Track).filter(Track.id == track_data.track_id).first()
    if not track:
        raise HTTPException(status_code=404, detail="Track not found")
    
    # Check if track already in playlist
    existing = db.query(PlaylistTrack).filter(
        PlaylistTrack.playlist_id == playlist_id,
        PlaylistTrack.track_id == track_data.track_id
    ).first()
    if existing:
        raise HTTPException(status_code=400, detail="Track already in playlist")
    
    # Get next order index
    max_order = db.query(PlaylistTrack).filter(
        PlaylistTrack.playlist_id == playlist_id
    ).count()
    
    playlist_track = PlaylistTrack(
        playlist_id=playlist_id,
        track_id=track_data.track_id,
        order_index=max_order
    )
    db.add(playlist_track)
    db.commit()
    
    return {"message": "Track added to playlist"}


@router.delete("/{playlist_id}/tracks/{track_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_track_from_playlist(
    playlist_id: int,
    track_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    playlist = db.query(Playlist).filter(Playlist.id == playlist_id).first()
    if not playlist:
        raise HTTPException(status_code=404, detail="Playlist not found")
    
    # Check if user owns this playlist
    if playlist.owner_id != current_user.id:
        raise HTTPException(status_code=403, detail="Access denied")
    
    playlist_track = db.query(PlaylistTrack).filter(
        PlaylistTrack.playlist_id == playlist_id,
        PlaylistTrack.track_id == track_id
    ).first()
    
    if not playlist_track:
        raise HTTPException(status_code=404, detail="Track not in playlist")
    
    db.delete(playlist_track)
    db.commit()
    return None
