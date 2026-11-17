import { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import {
  Box,
  Typography,
  Button,
  CircularProgress,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Card,
  CardContent,
  Chip,
  Skeleton,
} from '@mui/material'
import {
  Delete as DeleteIcon,
  Edit as EditIcon,
  PlayArrow,
  MusicNote,
  VideoLibrary,
  QueueMusic,
} from '@mui/icons-material'
import api from '../api/axios'
import { usePlayer } from '../contexts/PlayerContext'
import { useTVNavigation } from '../hooks/useTVNavigation'

// Color gradients for cards without thumbnails
const gradients = [
  'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
  'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)',
  'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)',
  'linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)',
  'linear-gradient(135deg, #fa709a 0%, #fee140 100%)',
  'linear-gradient(135deg, #30cfd0 0%, #330867 100%)',
  'linear-gradient(135deg, #a8edea 0%, #fed6e3 100%)',
  'linear-gradient(135deg, #ff9a9e 0%, #fecfef 100%)',
  'linear-gradient(135deg, #ffecd2 0%, #fcb69f 100%)',
  'linear-gradient(135deg, #ff6e7f 0%, #bfe9ff 100%)',
]

const getGradient = (id) => gradients[id % gradients.length]

const getThumbnailUrl = (track) => {
  if (!track?.thumbnail_path) return null
  const backendUrl = window.location.origin.replace(':8548', ':8547')
  const token = localStorage.getItem('token')
  return `${backendUrl}/tracks/${track.id}/thumbnail?token=${token}`
}

// Utility functions
const formatDuration = (seconds) => {
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = Math.floor(seconds % 60)
  if (h > 0) return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
  return `${m}:${s.toString().padStart(2, '0')}`
}

const formatViews = (views) => {
  if (views >= 1000000) return `${(views / 1000000).toFixed(1)}M`
  if (views >= 1000) return `${(views / 1000).toFixed(1)}K`
  return views
}

// TV-friendly action button component
const TVActionButton = ({ icon, label, onClick, disabled, focused, buttonRef, variant = 'outlined' }) => (
  <Button
    ref={buttonRef}
    variant={variant}
    startIcon={icon}
    onClick={onClick}
    disabled={disabled}
    tabIndex={0}
    sx={{
      minHeight: 64,
      px: 4,
      fontSize: '1.2rem',
      fontWeight: 600,
      backgroundColor: variant === 'contained' ? '#E53935' : 'rgba(255,255,255,0.08)',
      border: focused ? '4px solid #E53935' : variant === 'outlined' ? '2px solid rgba(255,255,255,0.2)' : 'none',
      borderRadius: '12px',
      color: '#fff',
      transition: 'all 0.2s ease',
      transform: focused ? 'scale(1.05)' : 'scale(1)',
      boxShadow: focused
        ? '0 8px 32px rgba(229,57,53,0.5), 0 0 0 2px rgba(255,255,255,0.3)'
        : '0 2px 8px rgba(0,0,0,0.3)',
      outline: 'none',
      '&:hover': {
        backgroundColor: variant === 'contained' ? '#D32F2F' : 'rgba(255,255,255,0.12)',
        transform: focused ? 'scale(1.05)' : 'scale(1.02)',
      },
      '&:disabled': {
        backgroundColor: 'rgba(255,255,255,0.05)',
        color: 'rgba(255,255,255,0.3)',
        border: 'none',
      },
    }}
  >
    {label}
  </Button>
)

// TV-friendly track card component
const TVTrackCard = ({ track, focused, onClick, onDelete, cardRef }) => {
  const isVideo = track.media_type === 'video'

  return (
    <Card
      ref={cardRef}
      onClick={onClick}
      tabIndex={0}
      sx={{
        cursor: 'pointer',
        backgroundColor: '#1a1a1a',
        border: focused ? '4px solid #E53935' : '4px solid transparent',
        borderRadius: '12px',
        transition: 'all 0.2s ease',
        transform: focused ? 'scale(1.08)' : 'scale(1)',
        boxShadow: focused
          ? '0 8px 32px rgba(229,57,53,0.5), 0 0 0 2px rgba(255,255,255,0.3)'
          : '0 2px 8px rgba(0,0,0,0.3)',
        outline: 'none',
        position: 'relative',
        '&:hover': {
          transform: focused ? 'scale(1.08)' : 'scale(1.02)',
        },
      }}
    >
      <Box
        sx={{
          position: 'relative',
          paddingTop: isVideo ? '56.25%' : '100%',
          backgroundColor: '#0a0a0a',
          overflow: 'hidden',
          borderRadius: '8px 8px 0 0',
        }}
      >
        {track.thumbnail_path ? (
          <img
            src={getThumbnailUrl(track)}
            alt={track.title}
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              width: '100%',
              height: '100%',
              objectFit: 'cover',
            }}
          />
        ) : (
          <Box
            sx={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: getGradient(track.id),
            }}
          >
            {isVideo ? (
              <VideoLibrary sx={{ fontSize: 64, color: 'rgba(255,255,255,0.6)' }} />
            ) : (
              <MusicNote sx={{ fontSize: 56, color: 'rgba(255,255,255,0.6)' }} />
            )}
          </Box>
        )}

        {/* Play overlay */}
        {focused && (
          <Box
            sx={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: 'rgba(0,0,0,0.4)',
              animation: 'fadeIn 0.2s ease',
              '@keyframes fadeIn': {
                from: { opacity: 0 },
                to: { opacity: 1 },
              },
            }}
          >
            <PlayArrow
              sx={{
                fontSize: 64,
                color: 'white',
                filter: 'drop-shadow(0 4px 12px rgba(0,0,0,0.8))',
              }}
            />
          </Box>
        )}

        {/* Resolution badge for videos */}
        {isVideo && track.resolution && (
          <Chip
            label={track.resolution}
            size="small"
            sx={{
              position: 'absolute',
              bottom: 10,
              right: 10,
              backgroundColor: 'rgba(0,0,0,0.8)',
              backdropFilter: 'blur(4px)',
              color: 'white',
              fontWeight: 700,
              fontSize: '0.85rem',
              height: 28,
            }}
          />
        )}

        {/* Duration badge */}
        {track.duration && (
          <Chip
            label={formatDuration(track.duration)}
            size="small"
            sx={{
              position: 'absolute',
              bottom: 10,
              left: 10,
              backgroundColor: 'rgba(0,0,0,0.8)',
              backdropFilter: 'blur(4px)',
              color: 'white',
              fontWeight: 600,
              fontSize: '0.8rem',
              height: 26,
            }}
          />
        )}

        {/* Delete button overlay - only visible when focused */}
        {focused && onDelete && (
          <Box
            sx={{
              position: 'absolute',
              top: 10,
              right: 10,
            }}
          >
            <Button
              onClick={(e) => {
                e.stopPropagation()
                onDelete(track.id)
              }}
              variant="contained"
              sx={{
                minWidth: 'auto',
                width: 48,
                height: 48,
                backgroundColor: 'rgba(229,57,53,0.9)',
                backdropFilter: 'blur(4px)',
                '&:hover': {
                  backgroundColor: '#E53935',
                },
              }}
            >
              <DeleteIcon sx={{ fontSize: 24 }} />
            </Button>
          </Box>
        )}
      </Box>

      <CardContent sx={{ p: '16px !important' }}>
        <Typography
          variant="body1"
          sx={{
            fontWeight: 700,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            display: '-webkit-box',
            WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical',
            color: '#f0f0f0',
            letterSpacing: '-0.02em',
            lineHeight: 1.3,
            mb: 0.5,
            minHeight: '2.6em',
          }}
        >
          {track.title}
        </Typography>
        <Typography
          variant="body2"
          color="text.secondary"
          sx={{
            fontSize: '0.95rem',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {track.artist?.name || track.channel?.name || 'Unknown'}
        </Typography>
        {track.views && (
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ fontSize: '0.85rem', display: 'block', mt: 0.5 }}
          >
            {formatViews(track.views)} views
          </Typography>
        )}
      </CardContent>
    </Card>
  )
}

// Loading skeleton for TV cards
const TVCardSkeleton = () => (
  <Box>
    <Skeleton
      variant="rectangular"
      sx={{
        paddingTop: '100%',
        borderRadius: '12px',
        backgroundColor: 'rgba(255,255,255,0.05)',
      }}
    />
    <Skeleton
      variant="text"
      width="90%"
      height={32}
      sx={{ mt: 2, backgroundColor: 'rgba(255,255,255,0.05)' }}
    />
    <Skeleton
      variant="text"
      width="60%"
      height={24}
      sx={{ backgroundColor: 'rgba(255,255,255,0.05)' }}
    />
  </Box>
)

const Playlist = () => {
  const { id } = useParams()
  const navigate = useNavigate()
  const [playlist, setPlaylist] = useState(null)
  const [loading, setLoading] = useState(true)
  const [openEdit, setOpenEdit] = useState(false)
  const [newName, setNewName] = useState('')
  const [navigationMode, setNavigationMode] = useState('actions') // 'actions' or 'tracks'
  const { playTrack } = usePlayer()
  const actionButtonsRef = useRef(null)

  useEffect(() => {
    fetchPlaylist()
  }, [id])

  const fetchPlaylist = async () => {
    try {
      const response = await api.get(`/playlists/${id}`)
      setPlaylist(response.data)
      setNewName(response.data.name)
    } catch (error) {
      console.error('Error fetching playlist:', error)
      if (error.response?.status === 404 || error.response?.status === 403) {
        navigate('/')
      }
    } finally {
      setLoading(false)
    }
  }

  const handleDelete = async () => {
    if (!window.confirm('Are you sure you want to delete this playlist?')) {
      return
    }

    try {
      await api.delete(`/playlists/${id}`)
      navigate('/')
    } catch (error) {
      console.error('Error deleting playlist:', error)
    }
  }

  const handleUpdate = async () => {
    try {
      await api.put(`/playlists/${id}`, { name: newName })
      setOpenEdit(false)
      fetchPlaylist()
    } catch (error) {
      console.error('Error updating playlist:', error)
    }
  }

  const handleRemoveTrack = async (trackId) => {
    try {
      await api.delete(`/playlists/${id}/tracks/${trackId}`)
      fetchPlaylist()
    } catch (error) {
      console.error('Error removing track:', error)
    }
  }

  const handlePlayAll = () => {
    if (playlist?.tracks && playlist.tracks.length > 0) {
      playTrack(playlist.tracks[0], playlist.tracks, 0)
    }
  }

  const handlePlay = (track) => {
    if (track.media_type === 'video') {
      navigate(`/video/${track.id}`)
    } else {
      const tracks = playlist.tracks || []
      playTrack(track, tracks, tracks.indexOf(track))
    }
  }

  // Action buttons navigation (Play All, Edit, Delete)
  const actionButtons = [
    {
      id: 'play-all',
      label: 'Play All',
      icon: <PlayArrow />,
      onClick: handlePlayAll,
      disabled: !playlist?.tracks || playlist.tracks.length === 0,
      variant: 'contained',
    },
    {
      id: 'edit',
      label: 'Edit',
      icon: <EditIcon />,
      onClick: () => setOpenEdit(true),
      disabled: false,
      variant: 'outlined',
    },
    {
      id: 'delete',
      label: 'Delete',
      icon: <DeleteIcon />,
      onClick: handleDelete,
      disabled: false,
      variant: 'outlined',
    },
  ]

  // Action buttons navigation
  const actionsNav = useTVNavigation({
    totalItems: actionButtons.length,
    onSelect: (index) => {
      const button = actionButtons[index]
      if (!button.disabled) {
        button.onClick()
      }
    },
    enabled: navigationMode === 'actions',
    categoryMode: true,
    initialFocus: 0,
  })

  // Tracks grid navigation (4 items per row)
  const tracksNav = useTVNavigation({
    itemsPerRow: 4,
    totalItems: playlist?.tracks?.length || 0,
    onSelect: (index) => handlePlay(playlist.tracks[index]),
    enabled: navigationMode === 'tracks',
    initialFocus: 0,
  })

  // Handle navigation mode switching
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' || (e.key === 'ArrowUp' && navigationMode === 'tracks' && tracksNav.focusedIndex < 4)) {
        e.preventDefault()
        setNavigationMode('actions')
      } else if (e.key === 'ArrowDown' && navigationMode === 'actions') {
        e.preventDefault()
        if (playlist?.tracks && playlist.tracks.length > 0) {
          setNavigationMode('tracks')
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [navigationMode, tracksNav.focusedIndex, playlist?.tracks])

  return (
    <Box
      sx={{
        minHeight: '100vh',
        backgroundColor: '#0f0f0f',
        pb: { xs: 15, sm: 14 },
      }}
    >
      {/* TV Header with Playlist Icon */}
      <Box
        sx={{
          px: 4,
          py: 3,
          display: 'flex',
          alignItems: 'center',
          gap: 2,
          borderBottom: '1px solid rgba(255,255,255,0.1)',
          mb: 3,
        }}
      >
        <QueueMusic sx={{ fontSize: 40, color: '#E53935' }} />
        <Box sx={{ flex: 1 }}>
          <Typography
            variant="h4"
            sx={{
              fontWeight: 800,
              color: '#fff',
              letterSpacing: '-0.03em',
            }}
          >
            {loading ? 'Loading...' : playlist?.name || 'Playlist not found'}
          </Typography>
          {!loading && playlist && (
            <Typography
              variant="body1"
              color="text.secondary"
              sx={{ mt: 0.5, fontSize: '1.1rem' }}
            >
              {playlist.tracks?.length || 0} tracks
            </Typography>
          )}
        </Box>
      </Box>

      {/* Loading State */}
      {loading ? (
        <Box sx={{ px: 4 }}>
          <Box sx={{ display: 'flex', gap: 2, mb: 4 }}>
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton
                key={i}
                variant="rectangular"
                width={200}
                height={64}
                sx={{ borderRadius: '12px', backgroundColor: 'rgba(255,255,255,0.05)' }}
              />
            ))}
          </Box>
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: 'repeat(4, 1fr)',
              gap: 3,
            }}
          >
            {Array.from({ length: 12 }).map((_, i) => (
              <TVCardSkeleton key={i} />
            ))}
          </Box>
        </Box>
      ) : !playlist ? (
        <Box
          sx={{
            textAlign: 'center',
            py: 8,
          }}
        >
          <QueueMusic sx={{ fontSize: 100, color: '#303030', mb: 3 }} />
          <Typography variant="h5" sx={{ color: '#909090', fontSize: '1.5rem', mb: 1 }}>
            Playlist not found
          </Typography>
          <Typography variant="body1" sx={{ color: '#606060', fontSize: '1.1rem' }}>
            The playlist you're looking for doesn't exist or you don't have access to it
          </Typography>
        </Box>
      ) : (
        <>
          {/* Action Buttons */}
          <Box
            ref={actionButtonsRef}
            sx={{
              px: 4,
              mb: 4,
              display: 'flex',
              gap: 2,
              flexWrap: 'wrap',
            }}
          >
            {actionButtons.map((button, index) => (
              <TVActionButton
                key={button.id}
                icon={button.icon}
                label={button.label}
                onClick={button.onClick}
                disabled={button.disabled}
                focused={navigationMode === 'actions' && actionsNav.focusedIndex === index}
                buttonRef={(el) => actionsNav.registerItem(index, el)}
                variant={button.variant}
              />
            ))}
          </Box>

          {/* Tracks Grid */}
          {playlist.tracks && playlist.tracks.length > 0 ? (
            <Box sx={{ px: 4 }}>
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(4, 1fr)',
                  gap: 3,
                }}
              >
                {playlist.tracks.map((track, index) => (
                  <TVTrackCard
                    key={`${track.id}-${index}`}
                    track={track}
                    focused={navigationMode === 'tracks' && tracksNav.focusedIndex === index}
                    onClick={() => handlePlay(track)}
                    onDelete={handleRemoveTrack}
                    cardRef={(el) => tracksNav.registerItem(index, el)}
                  />
                ))}
              </Box>
            </Box>
          ) : (
            <Box
              sx={{
                textAlign: 'center',
                py: 8,
              }}
            >
              <MusicNote sx={{ fontSize: 80, color: '#303030', mb: 2 }} />
              <Typography variant="h5" color="text.secondary" sx={{ fontSize: '1.5rem' }}>
                No tracks in this playlist
              </Typography>
              <Typography variant="body1" color="text.secondary" sx={{ mt: 1, fontSize: '1.1rem' }}>
                Add some tracks to get started
              </Typography>
            </Box>
          )}
        </>
      )}

      {/* Edit Playlist Dialog */}
      <Dialog
        open={openEdit}
        onClose={() => setOpenEdit(false)}
        maxWidth="sm"
        fullWidth
        PaperProps={{
          sx: {
            backgroundColor: '#1a1a1a',
            borderRadius: '16px',
          },
        }}
      >
        <DialogTitle sx={{ color: '#fff', fontSize: '1.5rem', fontWeight: 700 }}>
          Edit Playlist
        </DialogTitle>
        <DialogContent>
          <TextField
            fullWidth
            label="Playlist Name"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            margin="normal"
            autoFocus
            sx={{
              '& .MuiInputBase-root': {
                backgroundColor: '#0a0a0a',
                color: '#fff',
                fontSize: '1.2rem',
              },
              '& .MuiInputLabel-root': {
                color: '#909090',
                fontSize: '1.1rem',
              },
              '& .MuiOutlinedInput-notchedOutline': {
                borderColor: 'rgba(255,255,255,0.2)',
              },
            }}
          />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 3 }}>
          <Button
            onClick={() => setOpenEdit(false)}
            sx={{
              minHeight: 48,
              px: 3,
              fontSize: '1.1rem',
              color: '#909090',
            }}
          >
            Cancel
          </Button>
          <Button
            onClick={handleUpdate}
            variant="contained"
            disabled={!newName.trim()}
            sx={{
              minHeight: 48,
              px: 4,
              fontSize: '1.1rem',
              backgroundColor: '#E53935',
              '&:hover': {
                backgroundColor: '#D32F2F',
              },
            }}
          >
            Save
          </Button>
        </DialogActions>
      </Dialog>

      {/* Navigation Hints */}
      <Box
        sx={{
          position: 'fixed',
          bottom: 20,
          right: 20,
          backgroundColor: 'rgba(0,0,0,0.8)',
          backdropFilter: 'blur(10px)',
          px: 3,
          py: 2,
          borderRadius: '12px',
          border: '1px solid rgba(255,255,255,0.1)',
        }}
      >
        <Typography variant="caption" sx={{ color: '#909090', display: 'block', mb: 0.5 }}>
          {navigationMode === 'actions'
            ? 'Press ↓ to navigate tracks • ←/→ to switch actions'
            : 'Press ↑/↓/←/→ to navigate • ESC to go back'}
        </Typography>
        <Typography variant="caption" sx={{ color: '#fff', fontWeight: 600 }}>
          Press Enter to select • Delete button shows when track is focused
        </Typography>
      </Box>
    </Box>
  )
}

export default Playlist
