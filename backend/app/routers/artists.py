from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from ..database import get_db
from ..models import Artist, Track, User
from ..models import TRACK_VISIBLE
from ..schemas import ArtistResponse, TrackResponse
from ..auth import get_current_user

router = APIRouter(prefix="/artists", tags=["artists"])


@router.get("", response_model=List[ArtistResponse])
def get_artists(
    skip: int = 0,
    limit: int = 100,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    artists = db.query(Artist).offset(skip).limit(limit).all()
    return artists


@router.get("/{artist_id}", response_model=ArtistResponse)
def get_artist(
    artist_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    artist = db.query(Artist).filter(Artist.id == artist_id).first()
    if not artist:
        raise HTTPException(status_code=404, detail="Artist not found")
    return artist


@router.get("/{artist_id}/tracks", response_model=List[TrackResponse])
def get_artist_tracks(
    artist_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    artist = db.query(Artist).filter(Artist.id == artist_id).first()
    if not artist:
        raise HTTPException(status_code=404, detail="Artist not found")
    
    tracks = db.query(Track).filter(Track.artist_id == artist_id, TRACK_VISIBLE).all()
    return tracks
