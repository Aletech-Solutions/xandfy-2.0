from pydantic import BaseModel, EmailStr
from datetime import datetime
from typing import Optional, List


# User schemas
class UserBase(BaseModel):
    username: str
    email: EmailStr


class UserCreate(UserBase):
    password: str


class UserResponse(UserBase):
    id: int
    created_at: datetime
    
    class Config:
        from_attributes = True


class Token(BaseModel):
    access_token: str
    token_type: str


class TokenData(BaseModel):
    username: Optional[str] = None


# Artist schemas
class ArtistBase(BaseModel):
    name: str


class ArtistCreate(ArtistBase):
    pass


class ArtistResponse(ArtistBase):
    id: int
    
    class Config:
        from_attributes = True


# Album schemas
class AlbumBase(BaseModel):
    title: str
    cover_image_path: Optional[str] = None


class AlbumCreate(AlbumBase):
    artist_id: int


class AlbumResponse(AlbumBase):
    id: int
    artist_id: int
    artist: Optional[ArtistResponse] = None
    
    class Config:
        from_attributes = True


# Track schemas
class TrackBase(BaseModel):
    title: str
    duration: Optional[int] = None
    media_type: str = "audio"  # 'audio' or 'video'


class TrackCreate(TrackBase):
    artist_id: int
    album_id: Optional[int] = None
    file_path: str
    thumbnail_path: Optional[str] = None
    resolution: Optional[str] = None


class TrackResponse(TrackBase):
    id: int
    artist_id: int
    album_id: Optional[int] = None
    file_path: str
    thumbnail_path: Optional[str] = None
    resolution: Optional[str] = None
    artist: Optional[ArtistResponse] = None
    album: Optional[AlbumResponse] = None
    
    class Config:
        from_attributes = True


# Playlist schemas
class PlaylistBase(BaseModel):
    name: str


class PlaylistCreate(PlaylistBase):
    is_personal: bool = True


class PlaylistUpdate(BaseModel):
    name: Optional[str] = None


class PlaylistResponse(PlaylistBase):
    id: int
    owner_id: Optional[int] = None
    is_personal: bool
    created_at: datetime
    track_count: Optional[int] = None
    cover_track_ids: List[int] = []
    
    class Config:
        from_attributes = True


class PlaylistWithTracks(PlaylistResponse):
    tracks: List[TrackResponse] = []


class PlaylistTrackAdd(BaseModel):
    track_id: int


# YouTube Music Import schemas
class YouTubeImportRequest(BaseModel):
    playlist_url: str
    create_playlist: bool = True
    playlist_name: Optional[str] = None
    media_type: str = "audio"  # 'audio' or 'video'
    video_quality: Optional[str] = "1080p"  # for videos: '1080p', '720p', '480p', etc.


# Pagination schemas
from typing import TypeVar, Generic

T = TypeVar('T')

class PaginatedResponse(BaseModel, Generic[T]):
    items: List[T]
    total: int
    skip: int
    limit: int
    has_more: bool
    
    class Config:
        from_attributes = True


# Channel schemas
class ChannelBase(BaseModel):
    name: str
    description: Optional[str] = None
    channel_type: str = "music"  # 'music' or 'video'


class ChannelCreate(ChannelBase):
    pass


class ChannelResponse(ChannelBase):
    id: int
    thumbnail_path: Optional[str] = None
    owner_id: Optional[int] = None
    created_at: datetime
    subscriber_count: int = 0
    track_count: int = 0
    is_subscribed: bool = False
    cover_track_id: Optional[int] = None
    
    class Config:
        from_attributes = True


# Subscription schemas
class SubscriptionCreate(BaseModel):
    channel_id: int


class SubscriptionResponse(BaseModel):
    id: int
    user_id: int
    channel_id: int
    created_at: datetime
    channel: Optional[ChannelResponse] = None
    
    class Config:
        from_attributes = True
