import { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { MediaCard, CardSkeleton, MediaGrid, c, focusRing, thumbUrl, useGridColumns } from '../components/ui'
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
  DownloadRounded,
  DownloadDoneRounded,
  StopCircleOutlined,
} from '@mui/icons-material'
import api from '../api/axios'
import { usePlayer } from '../contexts/PlayerContext'
import { useOffline } from '../contexts/OfflineContext'
import { useTVNavigation } from '../hooks/useTVNavigation'
import { API_BASE } from '../api/base'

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
  const backendUrl = API_BASE
  const token = localStorage.getItem('token')
  return `${backendUrl}/tracks/${track.id}/thumbnail?token=${token}&w=480`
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

// Shared, restyled building blocks (components/ui)
const TVActionButton = ({ icon, label, onClick, disabled, focused, buttonRef, variant = 'outlined' }) => (
  <Box
    ref={buttonRef}
    onClick={disabled ? undefined : onClick}
    tabIndex={0}
    role="button"
    onKeyDown={(e) => !disabled && e.key === 'Enter' && onClick?.()}
    sx={{
      display: 'inline-flex', alignItems: 'center', gap: 1, height: variant === 'contained' ? 48 : 40,
      px: variant === 'contained' ? 2.75 : 1.75, borderRadius: '999px', cursor: disabled ? 'default' : 'pointer',
      backgroundColor: variant === 'contained' ? c.accent : c.surface2,
      border: `1px solid ${variant === 'contained' ? c.accent : c.border}`,
      color: '#fff', fontSize: variant === 'contained' ? 15 : 14, fontWeight: 600, opacity: disabled ? 0.4 : 1,
      transition: 'background-color .15s ease',
      '&:hover': { backgroundColor: disabled ? undefined : variant === 'contained' ? c.accentHover : c.surface3 },
      '& svg': { fontSize: '20px !important' },
      ...focusRing(focused),
    }}
  >
    {icon}
    {label}
  </Box>
)
const TVTrackCard = ({ track, onDelete, ...p }) => (
  <MediaCard item={track} aspect="video" onDelete={onDelete ? () => onDelete(track.id) : undefined} {...p} />
)
const TVCardSkeleton = () => <CardSkeleton aspect="video" />

const Playlist = () => {
  const gridColumns = useGridColumns()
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

  // Save the whole playlist on this device (offline downloads)
  const offline = useOffline()
  const uniqueTracks = [...new Map((playlist?.tracks || []).map((t) => [t.id, t])).values()]
  const savedCount = uniqueTracks.filter((t) => offline.downloads[t.id]).length
  const busyCount = uniqueTracks.filter((t) => offline.progress[t.id] !== undefined || offline.queued[t.id]).length
  const failedCount = uniqueTracks.filter((t) => !offline.downloads[t.id] && offline.errors[t.id]).length
  const allSaved = uniqueTracks.length > 0 && savedCount === uniqueTracks.length
  const downloadButton = busyCount
    ? {
        label: `Downloading ${savedCount}/${uniqueTracks.length} · Stop`,
        icon: <StopCircleOutlined />,
        onClick: () => offline.cancelMany(uniqueTracks),
      }
    : allSaved
      ? {
          label: 'Downloaded',
          icon: <DownloadDoneRounded sx={{ color: '#10b981' }} />,
          onClick: async () => {
            if (!window.confirm(`Remove the ${uniqueTracks.length} downloaded items of this playlist from this device?`)) return
            for (const t of uniqueTracks) await offline.remove(t.id)
          },
        }
      : {
          label: failedCount
            ? `Retry download (${uniqueTracks.length - savedCount} left)`
            : savedCount
              ? `Download ${uniqueTracks.length - savedCount} more`
              : 'Download',
          icon: <DownloadRounded />,
          onClick: () => offline.downloadMany(uniqueTracks),
        }

  // Action buttons navigation (Play All, Download, Edit, Delete)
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
      id: 'download',
      ...downloadButton,
      disabled: uniqueTracks.length === 0,
      variant: 'outlined',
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
    itemsPerRow: gridColumns,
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
        pb: { xs: 15, sm: 14 },
      }}
    >
      {/* Playlist header: artwork mosaic, name, count and length */}
      <Box sx={{ display: 'flex', alignItems: { xs: 'flex-start', sm: 'flex-end' }, flexDirection: { xs: 'column', sm: 'row' }, gap: { xs: 2, md: 3 }, mb: { xs: 3, md: 4 } }}>
        <Box
          sx={{
            width: { xs: 140, md: 184 },
            aspectRatio: '1 / 1',
            borderRadius: '16px',
            overflow: 'hidden',
            flexShrink: 0,
            backgroundColor: c.surface2,
            boxShadow: '0 18px 50px rgba(0,0,0,0.5)',
            display: 'grid',
            gridTemplateColumns: (playlist?.tracks || []).filter((x) => x.thumbnail_path).length >= 4 ? '1fr 1fr' : '1fr',
            placeItems: (playlist?.tracks || []).filter((x) => x.thumbnail_path).length ? 'stretch' : 'center',
          }}
        >
          {(playlist?.tracks || []).filter((x) => x.thumbnail_path).length ? (
            ((playlist?.tracks || []).filter((x) => x.thumbnail_path).length >= 4 ? (playlist?.tracks || []).filter((x) => x.thumbnail_path).slice(0, 4) : (playlist?.tracks || []).filter((x) => x.thumbnail_path).slice(0, 1)).map((x) => (
              <img key={x.id} alt="" src={thumbUrl(x.id, 320)} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
            ))
          ) : (
            <QueueMusic sx={{ fontSize: 56, color: c.text3 }} />
          )}
        </Box>
        <Box sx={{ minWidth: 0 }}>
          <Typography sx={{ fontSize: 12, fontWeight: 700, letterSpacing: '.08em', textTransform: 'uppercase', color: c.text2, mb: 0.5 }}>
            Playlist
          </Typography>
          <Typography component="h1" sx={{ fontSize: { xs: 28, md: 44 }, fontWeight: 800, letterSpacing: '-0.04em', lineHeight: 1.05, color: c.text, wordBreak: 'break-word' }}>
            {loading ? 'Loading…' : playlist?.name || 'Playlist not found'}
          </Typography>
          {!loading && playlist && (
            <Typography sx={{ mt: 0.75, fontSize: 14, color: c.text2 }}>
              {playlist.tracks?.length || 0} {(playlist.tracks?.length || 0) === 1 ? 'item' : 'items'}
              {(() => {
                const secs = (playlist.tracks || []).reduce((a, x) => a + (x.duration || 0), 0)
                if (!secs) return ''
                const h = Math.floor(secs / 3600), m = Math.round((secs % 3600) / 60)
                return ` · ${h ? `${h} h ` : ''}${m} min`
              })()}
            </Typography>
          )}
        </Box>
      </Box>

      {/* Loading State */}
      {loading ? (
        <Box>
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
          <MediaGrid aspect="video">
            {Array.from({ length: 12 }).map((_, i) => (
              <TVCardSkeleton key={i} />
            ))}
          </MediaGrid>
        </Box>
      ) : !playlist ? (
        <Box
          sx={{
            textAlign: 'center',
            py: 8,
          }}
        >
          <QueueMusic sx={{ fontSize: 100, color: '#303030', mb: 3 }} />
          <Typography variant="h5" sx={{ color: '#a1a1aa', fontSize: '1.5rem', mb: 1 }}>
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
              mb: { xs: 3, md: 4 },
              display: 'flex',
              gap: 1,
              flexWrap: 'wrap',
              alignItems: 'center',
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
            <Box>
              <MediaGrid aspect="video">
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
              </MediaGrid>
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
            backgroundColor: '#1c1c21',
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
                backgroundColor: 'transparent',
                color: '#fff',
                fontSize: '1.2rem',
              },
              '& .MuiInputLabel-root': {
                color: '#a1a1aa',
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
              color: '#a1a1aa',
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
              backgroundColor: '#ef4444',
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
      <Box className="tv-hint"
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
        <Typography variant="caption" sx={{ color: '#a1a1aa', display: 'block', mb: 0.5 }}>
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
