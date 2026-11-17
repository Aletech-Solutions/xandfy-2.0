import React, { useState, useEffect, useRef } from 'react'
import {
  Box,
  Typography,
  Chip,
  Avatar,
  Skeleton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  IconButton,
  Tooltip,
} from '@mui/material'
import {
  ThumbUp,
  ThumbDown,
  Share,
  PlaylistAdd,
  PlayArrow,
  VideoLibrary,
  Delete as DeleteIcon,
  ArrowBack,
  AccessTime,
  HighQuality,
} from '@mui/icons-material'
import { useParams, useNavigate } from 'react-router-dom'
import api from '../api/axios'
import { usePlayer } from '../contexts/PlayerContext'
import { useTVNavigation } from '../hooks/useTVNavigation'
import AddToPlaylistDialog from '../components/AddToPlaylistDialog'

const getThumbnailUrl = (video) => {
  if (!video?.thumbnail_path) return null
  const backendUrl = window.location.origin.replace(':8548', ':8547')
  const token = localStorage.getItem('token')
  return `${backendUrl}/tracks/${video.id}/thumbnail?token=${token}&w=480`
}

const getStreamUrl = (trackId) => {
  const backendUrl = window.location.origin.replace(':8548', ':8547')
  const token = localStorage.getItem('token')
  return `${backendUrl}/tracks/${trackId}/stream?token=${token}`
}

const gradients = [
  'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
  'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)',
  'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)',
  'linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)',
  'linear-gradient(135deg, #fa709a 0%, #fee140 100%)',
  'linear-gradient(135deg, #30cfd0 0%, #330867 100%)',
]
const getGradient = (id) => gradients[id % gradients.length]

const formatDuration = (seconds) => {
  if (!seconds) return '0:00'
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = Math.floor(seconds % 60)
  if (h > 0) return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
  return `${m}:${s.toString().padStart(2, '0')}`
}

const formatDate = (dateString) => {
  if (!dateString) return null
  const date = new Date(dateString)
  if (isNaN(date.getTime())) return null
  const now = new Date()
  const diffDays = Math.ceil(Math.abs(now - date) / (1000 * 60 * 60 * 24))
  if (diffDays <= 1) return 'Today'
  if (diffDays < 7) return `${diffDays} days ago`
  if (diffDays < 30) return `${Math.floor(diffDays / 7)} weeks ago`
  if (diffDays < 365) return `${Math.floor(diffDays / 30)} months ago`
  return `${Math.floor(diffDays / 365)} years ago`
}

// Compact action button for the toolbar row
const ActionBtn = ({ label, icon: Icon, focused, onClick, btnRef, destructive = false }) => (
  <Box
    ref={btnRef}
    onClick={onClick}
    tabIndex={0}
    sx={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      gap: { xs: 0.5, sm: 0.75 },
      px: { xs: 1.5, sm: 2, md: 2.5 },
      py: { xs: 1, sm: 1.25, md: 1.5 },
      cursor: 'pointer',
      borderRadius: { xs: '8px', sm: '10px' },
      border: focused
        ? `2px solid ${destructive ? '#E53935' : 'rgba(255,255,255,0.8)'}`
        : '2px solid transparent',
      backgroundColor: focused
        ? destructive ? 'rgba(229,57,53,0.15)' : 'rgba(255,255,255,0.1)'
        : 'rgba(255,255,255,0.05)',
      transform: focused ? 'scale(1.08)' : 'scale(1)',
      transition: 'all 0.18s ease',
      outline: 'none',
      minWidth: { xs: 60, sm: 70, md: 80 },
      '&:hover': {
        backgroundColor: destructive ? 'rgba(229,57,53,0.12)' : 'rgba(255,255,255,0.09)',
      },
    }}
  >
    <Icon
      sx={{
        fontSize: { xs: 20, sm: 23, md: 26 },
        color: focused
          ? destructive ? '#E53935' : '#fff'
          : destructive ? 'rgba(229,57,53,0.7)' : 'rgba(255,255,255,0.6)',
        transition: 'color 0.18s',
      }}
    />
    <Typography
      sx={{
        fontSize: { xs: '0.6rem', sm: '0.65rem', md: '0.7rem' },
        fontWeight: focused ? 700 : 500,
        color: focused
          ? destructive ? '#E53935' : '#fff'
          : 'rgba(255,255,255,0.45)',
        textTransform: 'uppercase',
        letterSpacing: '0.06em',
        lineHeight: 1,
        transition: 'color 0.18s',
      }}
    >
      {label}
    </Typography>
  </Box>
)

// Related video card — horizontal, clean
const RelatedCard = ({ video, focused, onClick, cardRef }) => (
  <Box
    ref={cardRef}
    onClick={onClick}
    tabIndex={0}
    sx={{
      display: 'flex',
      gap: { xs: 1.25, sm: 1.5 },
      p: { xs: 1, sm: 1.25 },
      borderRadius: { xs: '8px', sm: '10px' },
      cursor: 'pointer',
      border: focused ? '2px solid #E53935' : '2px solid transparent',
      backgroundColor: focused ? 'rgba(229,57,53,0.08)' : 'rgba(255,255,255,0.03)',
      transform: focused ? 'scale(1.02)' : 'scale(1)',
      transition: 'all 0.18s ease',
      outline: 'none',
      '&:hover': {
        backgroundColor: 'rgba(255,255,255,0.06)',
      },
    }}
  >
    {/* Thumbnail */}
    <Box
      sx={{
        position: 'relative',
        width: { xs: 120, sm: 140, md: 148 },
        height: { xs: 67, sm: 78, md: 83 },
        flexShrink: 0,
        borderRadius: { xs: '6px', sm: '7px' },
        overflow: 'hidden',
        backgroundColor: '#111',
      }}
    >
      {video.thumbnail_path ? (
        <img
          loading="lazy"
          decoding="async"
          src={getThumbnailUrl(video)}
          alt={video.title}
          style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
        />
      ) : (
        <Box
          sx={{
            width: '100%',
            height: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: getGradient(video.id),
          }}
        >
          <VideoLibrary sx={{ fontSize: 32, color: 'rgba(255,255,255,0.4)' }} />
        </Box>
      )}

      {focused && (
        <Box
          sx={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: 'rgba(0,0,0,0.45)',
          }}
        >
          <PlayArrow sx={{ fontSize: 36, color: '#fff', filter: 'drop-shadow(0 2px 8px rgba(0,0,0,0.8))' }} />
        </Box>
      )}

      {video.duration && (
        <Box
          sx={{
            position: 'absolute',
            bottom: 4,
            right: 5,
            backgroundColor: 'rgba(0,0,0,0.82)',
            borderRadius: '4px',
            px: 0.75,
            py: 0.25,
          }}
        >
          <Typography sx={{ fontSize: '0.7rem', fontWeight: 700, color: '#fff', lineHeight: 1.4 }}>
            {formatDuration(video.duration)}
          </Typography>
        </Box>
      )}
    </Box>

    {/* Info */}
    <Box sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: { xs: 0.35, sm: 0.5 } }}>
      <Typography
        sx={{
          fontWeight: 600,
          fontSize: { xs: '0.8rem', sm: '0.85rem', md: '0.88rem' },
          color: focused ? '#fff' : '#d0d0d0',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          display: '-webkit-box',
          WebkitLineClamp: 2,
          WebkitBoxOrient: 'vertical',
          lineHeight: 1.35,
          transition: 'color 0.18s',
        }}
      >
        {video.title}
      </Typography>
      <Typography
        sx={{
          fontSize: { xs: '0.7rem', sm: '0.74rem', md: '0.78rem' },
          color: 'rgba(255,255,255,0.38)',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
        }}
      >
        {video.artist?.name || 'Unknown'}
      </Typography>
      {video.resolution && (
        <Typography sx={{ fontSize: { xs: '0.65rem', sm: '0.68rem', md: '0.7rem' }, color: 'rgba(229,57,53,0.7)', fontWeight: 600 }}>
          {video.resolution}
        </Typography>
      )}
    </Box>
  </Box>
)

const VideoPlayerPage = () => {
  const { id } = useParams()
  const navigate = useNavigate()
  const { playTrack, currentTrack } = usePlayer()
  const videoRef = useRef(null)
  const playerContainerRef = useRef(null)

  const [video, setVideo] = useState(null)
  const [relatedVideos, setRelatedVideos] = useState([])
  const [loading, setLoading] = useState(true)
  const [addToPlaylistOpen, setAddToPlaylistOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [navigationMode, setNavigationMode] = useState('actions')

  useEffect(() => {
    fetchVideo()
    fetchRelatedVideos()
  }, [id])

  useEffect(() => {
    if (video && (!currentTrack || currentTrack.id !== video.id)) {
      playTrack(video)
    }
  }, [video])

  const fetchVideo = async () => {
    try {
      setLoading(true)
      const response = await api.get(`/tracks/${id}`)
      setVideo(response.data)
    } catch (error) {
      console.error('Error fetching video:', error)
    } finally {
      setLoading(false)
    }
  }

  const fetchRelatedVideos = async () => {
    try {
      const response = await api.get('/tracks/search', {
        params: { media_type: 'video', limit: 20 },
      })
      setRelatedVideos(response.data.items.filter((v) => v.id !== parseInt(id)))
    } catch (error) {
      console.error('Error fetching related videos:', error)
    }
  }

  const handleVideoClick = (relatedVideo) => navigate(`/video/${relatedVideo.id}`)
  const handleChannelClick = () => { if (video?.artist?.id) navigate(`/artist/${video.artist.id}`) }

  const handleDeleteConfirm = async () => {
    try {
      setDeleting(true)
      await api.delete(`/tracks/${video.id}`)
      navigate('/videos')
    } catch (err) {
      console.error('Error deleting video:', err)
      setDeleting(false)
      setDeleteOpen(false)
    }
  }

  const actionButtons = [
    { label: 'Like', icon: ThumbUp, onClick: () => {} },
    { label: 'Dislike', icon: ThumbDown, onClick: () => {} },
    { label: 'Share', icon: Share, onClick: () => {} },
    { label: 'Save', icon: PlaylistAdd, onClick: () => setAddToPlaylistOpen(true) },
    { label: 'Delete', icon: DeleteIcon, onClick: () => setDeleteOpen(true), destructive: true },
  ]

  const actionsNav = useTVNavigation({
    itemsPerRow: actionButtons.length,
    totalItems: actionButtons.length,
    onSelect: (index) => actionButtons[index].onClick(),
    enabled: navigationMode === 'actions',
    initialFocus: 0,
  })

  const relatedNav = useTVNavigation({
    itemsPerRow: 1,
    totalItems: relatedVideos.length,
    onSelect: (index) => handleVideoClick(relatedVideos[index]),
    enabled: navigationMode === 'related',
    initialFocus: 0,
  })

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        setNavigationMode('actions')
      } else if (e.key === 'ArrowRight' && navigationMode === 'actions') {
        const isLastAction = actionsNav.focusedIndex === actionButtons.length - 1
        if (isLastAction && relatedVideos.length > 0) {
          e.preventDefault()
          setNavigationMode('related')
        }
      } else if (e.key === 'ArrowLeft' && navigationMode === 'related') {
        e.preventDefault()
        setNavigationMode('actions')
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [navigationMode, actionsNav.focusedIndex, relatedVideos.length])

  // ── Loading skeleton ──────────────────────────────────────────────────────
  if (loading) {
    return (
      <Box sx={{ minHeight: '100vh', backgroundColor: '#0a0a0a', p: { xs: 2, sm: 2.5, md: 3 } }}>
        <Box sx={{ display: 'flex', flexDirection: { xs: 'column', lg: 'row' }, gap: { xs: 2, sm: 2.5, md: 3 } }}>
          <Box sx={{ flex: 1 }}>
            <Skeleton variant="rectangular" sx={{ paddingTop: '56.25%', borderRadius: { xs: '8px', sm: '12px', md: '14px' }, backgroundColor: 'rgba(255,255,255,0.05)', mb: { xs: 1.5, sm: 2, md: 2.5 } }} />
            <Skeleton variant="text" width="75%" height={{ xs: 36, sm: 40, md: 44 }} sx={{ mb: 1.5, backgroundColor: 'rgba(255,255,255,0.05)' }} />
            <Skeleton variant="text" width="45%" height={{ xs: 24, sm: 26, md: 28 }} sx={{ backgroundColor: 'rgba(255,255,255,0.05)' }} />
          </Box>
          <Box sx={{ width: { xs: '100%', lg: 360 }, flexShrink: 0, maxHeight: { xs: 400, lg: 'none' } }}>
            {[1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} variant="rectangular" height={{ xs: 75, sm: 85, md: 90 }} sx={{ mb: 1.5, borderRadius: { xs: '8px', sm: '10px' }, backgroundColor: 'rgba(255,255,255,0.05)' }} />
            ))}
          </Box>
        </Box>
      </Box>
    )
  }

  // ── Not found ─────────────────────────────────────────────────────────────
  if (!video) {
    return (
      <Box sx={{ minHeight: '100vh', backgroundColor: '#0a0a0a', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Box sx={{ textAlign: 'center' }}>
          <VideoLibrary sx={{ fontSize: 100, color: '#333', mb: 2 }} />
          <Typography variant="h5" color="text.secondary" fontWeight={700}>Video not found</Typography>
        </Box>
      </Box>
    )
  }

  const dateLabel = formatDate(video.created_at)

  // ── Main render ───────────────────────────────────────────────────────────
  return (
    <Box sx={{ minHeight: '100vh', backgroundColor: '#0a0a0a', pb: { xs: 2, sm: 3, md: 5 } }}>

      {/* Slim header */}
      <Box
        sx={{
          px: { xs: 2, sm: 2.5, md: 3 },
          py: { xs: 1.5, sm: 1.75 },
          display: 'flex',
          alignItems: 'center',
          gap: { xs: 1.5, sm: 2 },
          borderBottom: '1px solid rgba(255,255,255,0.07)',
          mb: 0,
        }}
      >
        <Box
          onClick={() => navigate(-1)}
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: { xs: 0.5, sm: 1 },
            cursor: 'pointer',
            color: 'rgba(255,255,255,0.5)',
            borderRadius: '8px',
            px: { xs: 1, sm: 1.5 },
            py: 0.75,
            transition: 'all 0.15s',
            '&:hover': { color: '#fff', backgroundColor: 'rgba(255,255,255,0.07)' },
          }}
        >
          <ArrowBack sx={{ fontSize: { xs: 18, sm: 20 } }} />
          <Typography sx={{ fontSize: { xs: '0.8rem', sm: '0.9rem' }, fontWeight: 600, letterSpacing: '-0.01em', display: { xs: 'none', sm: 'block' } }}>Back</Typography>
        </Box>

        <Box sx={{ width: 1, height: 20, backgroundColor: 'rgba(255,255,255,0.1)', display: { xs: 'none', sm: 'block' } }} />

        <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1, sm: 1.5 } }}>
          <VideoLibrary sx={{ fontSize: { xs: 18, sm: 20, md: 22 }, color: '#E53935' }} />
          <Typography sx={{ fontWeight: 700, color: '#fff', fontSize: { xs: '0.85rem', sm: '0.95rem', md: '1rem' }, letterSpacing: '-0.02em' }}>
            Now Playing
          </Typography>
        </Box>
      </Box>

      {/* Main layout */}
      <Box sx={{ display: 'flex', flexDirection: { xs: 'column', lg: 'row' }, gap: 0, minHeight: { lg: 'calc(100vh - 57px)' } }}>

        {/* ── Left: Player + Info ─────────────────────────────────────── */}
        <Box
          sx={{
            flex: 1,
            minWidth: 0,
            display: 'flex',
            flexDirection: 'column',
            overflowY: 'auto',
            px: { xs: 2, sm: 2.5, md: 3 },
            pt: { xs: 1.5, sm: 2, md: 2.5 },
            pb: { xs: 2, sm: 2.5, md: 3 },
            '&::-webkit-scrollbar': { width: 4 },
            '&::-webkit-scrollbar-track': { backgroundColor: 'transparent' },
            '&::-webkit-scrollbar-thumb': { backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: 2 },
          }}
        >
          {/* Video player */}
          <Box
            ref={playerContainerRef}
            sx={{
              position: 'relative',
              paddingTop: '56.25%',
              backgroundColor: '#000',
              borderRadius: { xs: '8px', sm: '12px', md: '14px' },
              overflow: 'hidden',
              mb: { xs: 1.5, sm: 2, md: 2.5 },
              boxShadow: '0 12px 48px rgba(0,0,0,0.7)',
              flexShrink: 0,
            }}
          >
            {currentTrack?.id === video.id && currentTrack.media_type === 'video' ? (
              <video
                ref={videoRef}
                controls
                autoPlay
                style={{
                  position: 'absolute',
                  top: 0, left: 0,
                  width: '100%', height: '100%',
                  objectFit: 'contain',
                  backgroundColor: '#000',
                }}
                src={getStreamUrl(video.id)}
              />
            ) : (
              <Box
                sx={{
                  position: 'absolute',
                  inset: 0,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  backgroundImage: video.thumbnail_path ? `url(${getThumbnailUrl(video)})` : 'none',
                  backgroundSize: 'cover',
                  backgroundPosition: 'center',
                  backgroundColor: '#111',
                  '&::before': {
                    content: '""',
                    position: 'absolute',
                    inset: 0,
                    backgroundColor: 'rgba(0,0,0,0.35)',
                  },
                }}
                onClick={() => playTrack(video)}
              >
                <Box
                  sx={{
                    position: 'relative',
                    zIndex: 1,
                    width: 88,
                    height: 88,
                    borderRadius: '50%',
                    backgroundColor: '#E53935',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    boxShadow: '0 6px 30px rgba(229,57,53,0.55)',
                    transition: 'transform 0.2s, box-shadow 0.2s',
                    '&:hover': { transform: 'scale(1.1)', boxShadow: '0 8px 40px rgba(229,57,53,0.7)' },
                  }}
                >
                  <PlayArrow sx={{ fontSize: 52, color: '#fff', ml: 0.5 }} />
                </Box>
              </Box>
            )}
          </Box>

          {/* Title */}
          <Typography
            sx={{
              fontWeight: 800,
              color: '#f5f5f5',
              fontSize: { xs: '1.1rem', sm: '1.3rem', md: '1.5rem' },
              letterSpacing: '-0.03em',
              lineHeight: 1.25,
              mb: { xs: 1, sm: 1.25 },
            }}
          >
            {video.title}
          </Typography>

          {/* Metadata row */}
          <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: { xs: 0.75, sm: 1 }, mb: { xs: 1.5, sm: 2 } }}>
            {video.resolution && (
              <Chip
                label={video.resolution}
                size="small"
                sx={{
                  backgroundColor: 'rgba(229,57,53,0.15)',
                  color: '#E53935',
                  fontWeight: 700,
                  fontSize: { xs: '0.7rem', sm: '0.75rem', md: '0.8rem' },
                  height: { xs: 22, sm: 24, md: 26 },
                  border: '1px solid rgba(229,57,53,0.3)',
                }}
              />
            )}
            {video.duration && (
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                <AccessTime sx={{ fontSize: { xs: 13, sm: 14, md: 15 }, color: 'rgba(255,255,255,0.3)' }} />
                <Typography sx={{ fontSize: { xs: '0.75rem', sm: '0.8rem', md: '0.88rem' }, color: 'rgba(255,255,255,0.45)', fontWeight: 500 }}>
                  {formatDuration(video.duration)}
                </Typography>
              </Box>
            )}
            {dateLabel && (
              <Typography sx={{ fontSize: { xs: '0.75rem', sm: '0.8rem', md: '0.88rem' }, color: 'rgba(255,255,255,0.3)', fontWeight: 400 }}>
                {dateLabel}
              </Typography>
            )}
          </Box>

          {/* Channel / Artist row */}
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: { xs: 1.25, sm: 1.5 },
              mb: { xs: 2, sm: 2.5 },
              cursor: video?.artist?.id ? 'pointer' : 'default',
            }}
            onClick={handleChannelClick}
          >
            <Avatar
              sx={{
                width: { xs: 36, sm: 38, md: 40 },
                height: { xs: 36, sm: 38, md: 40 },
                backgroundColor: '#E53935',
                fontSize: { xs: '0.9rem', sm: '0.95rem', md: '1rem' },
                fontWeight: 700,
                flexShrink: 0,
              }}
            >
              {video.artist?.name?.charAt(0)?.toUpperCase() || 'A'}
            </Avatar>
            <Box>
              <Typography sx={{ fontWeight: 700, color: '#e0e0e0', fontSize: { xs: '0.85rem', sm: '0.9rem', md: '0.95rem' }, lineHeight: 1.3 }}>
                {video.artist?.name || 'Unknown Artist'}
              </Typography>
              <Typography sx={{ fontSize: { xs: '0.7rem', sm: '0.74rem', md: '0.78rem' }, color: 'rgba(255,255,255,0.3)' }}>Artist</Typography>
            </Box>
          </Box>

          {/* Divider */}
          <Box sx={{ height: 1, backgroundColor: 'rgba(255,255,255,0.07)', mb: { xs: 2, sm: 2.5 } }} />

          {/* Action toolbar */}
          <Box sx={{ display: 'flex', gap: { xs: 0.75, sm: 1 }, flexWrap: 'wrap', mb: { xs: 2, sm: 2.5, md: 3 } }}>
            {actionButtons.map((btn, i) => (
              <ActionBtn
                key={i}
                label={btn.label}
                icon={btn.icon}
                focused={navigationMode === 'actions' && actionsNav.focusedIndex === i}
                onClick={btn.onClick}
                btnRef={(el) => actionsNav.registerItem(i, el)}
                destructive={btn.destructive}
              />
            ))}
          </Box>

          {/* Album info if present */}
          {video.album && (
            <Box
              sx={{
                px: 2,
                py: 1.5,
                backgroundColor: 'rgba(255,255,255,0.04)',
                borderRadius: '8px',
                border: '1px solid rgba(255,255,255,0.07)',
              }}
            >
              <Typography sx={{ fontSize: '0.88rem', color: 'rgba(255,255,255,0.4)' }}>
                Album:{' '}
                <span style={{ color: '#d0d0d0', fontWeight: 600 }}>{video.album.title}</span>
              </Typography>
            </Box>
          )}
        </Box>

        {/* ── Right: Related videos ───────────────────────────────────── */}
        <Box
          sx={{
            width: { xs: '100%', lg: 360 },
            flexShrink: 0,
            borderLeft: { xs: 'none', lg: '1px solid rgba(255,255,255,0.07)' },
            borderTop: { xs: '1px solid rgba(255,255,255,0.07)', lg: 'none' },
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            maxHeight: { xs: '500px', lg: 'none' },
          }}
        >
          {/* Panel header */}
          <Box
            sx={{
              px: { xs: 2, sm: 2.5 },
              pt: { xs: 2, sm: 2.5 },
              pb: { xs: 1.25, sm: 1.5 },
              flexShrink: 0,
              borderBottom: '1px solid rgba(255,255,255,0.06)',
            }}
          >
            <Typography
              sx={{
                fontWeight: 700,
                color: '#fff',
                fontSize: { xs: '0.85rem', sm: '0.9rem', md: '0.95rem' },
                letterSpacing: '-0.01em',
              }}
            >
              Up Next
            </Typography>
            <Typography sx={{ fontSize: { xs: '0.7rem', sm: '0.75rem' }, color: 'rgba(255,255,255,0.3)', mt: 0.25 }}>
              {relatedVideos.length} video{relatedVideos.length !== 1 ? 's' : ''}
            </Typography>
          </Box>

          {/* Scrollable list */}
          <Box
            sx={{
              flex: 1,
              overflowY: 'auto',
              px: { xs: 1.25, sm: 1.5 },
              py: { xs: 1.25, sm: 1.5 },
              display: 'flex',
              flexDirection: 'column',
              gap: { xs: 0.5, sm: 0.75 },
              '&::-webkit-scrollbar': { width: 3 },
              '&::-webkit-scrollbar-track': { backgroundColor: 'transparent' },
              '&::-webkit-scrollbar-thumb': { backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 2 },
            }}
          >
            {relatedVideos.length > 0 ? (
              relatedVideos.map((rv, i) => (
                <RelatedCard
                  key={rv.id}
                  video={rv}
                  focused={navigationMode === 'related' && relatedNav.focusedIndex === i}
                  onClick={() => handleVideoClick(rv)}
                  cardRef={(el) => relatedNav.registerItem(i, el)}
                />
              ))
            ) : (
              <Box sx={{ textAlign: 'center', py: 6 }}>
                <VideoLibrary sx={{ fontSize: 48, color: '#333', mb: 1.5 }} />
                <Typography sx={{ fontSize: '0.9rem', color: 'rgba(255,255,255,0.25)' }}>
                  No related videos
                </Typography>
              </Box>
            )}
          </Box>
        </Box>
      </Box>

      {/* Navigation hint - Hide on mobile */}
      <Box
        sx={{
          display: { xs: 'none', md: 'block' },
          position: 'fixed',
          bottom: 16,
          right: 16,
          backgroundColor: 'rgba(0,0,0,0.75)',
          backdropFilter: 'blur(12px)',
          px: 2.5,
          py: 1.5,
          borderRadius: '10px',
          border: '1px solid rgba(255,255,255,0.08)',
        }}
      >
        <Typography sx={{ fontSize: '0.7rem', color: 'rgba(255,255,255,0.35)', display: 'block', mb: 0.25 }}>
          Arrow keys to navigate
        </Typography>
        <Typography sx={{ fontSize: '0.7rem', color: 'rgba(255,255,255,0.65)', fontWeight: 600 }}>
          Enter to select · Esc to back
        </Typography>
      </Box>

      {/* Add to Playlist */}
      {video && (
        <AddToPlaylistDialog
          open={addToPlaylistOpen}
          onClose={() => setAddToPlaylistOpen(false)}
          trackId={video.id}
          trackTitle={video.title}
        />
      )}

      {/* Delete confirmation */}
      <Dialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        maxWidth="xs"
        fullWidth
        PaperProps={{
          sx: { backgroundColor: '#141414', borderRadius: '14px', border: '1px solid rgba(255,255,255,0.1)' },
        }}
      >
        <DialogTitle sx={{ color: '#f0f0f0', fontWeight: 700, fontSize: '1.2rem', pb: 1 }}>
          Delete video?
        </DialogTitle>
        <DialogContent>
          <Typography sx={{ fontSize: '0.95rem', color: 'rgba(255,255,255,0.55)', lineHeight: 1.6 }}>
            <span style={{ color: '#f0f0f0', fontWeight: 600 }}>{video?.title}</span> will be permanently
            removed from your library and deleted from disk. This cannot be undone.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ p: 2.5, gap: 1.5 }}>
          <Button
            onClick={() => setDeleteOpen(false)}
            disabled={deleting}
            sx={{ color: 'rgba(255,255,255,0.5)', fontWeight: 600, fontSize: '0.9rem', px: 2.5, '&:hover': { backgroundColor: 'rgba(255,255,255,0.06)' } }}
          >
            Cancel
          </Button>
          <Button
            onClick={handleDeleteConfirm}
            disabled={deleting}
            sx={{
              backgroundColor: '#E53935',
              color: '#fff',
              fontWeight: 700,
              fontSize: '0.9rem',
              px: 2.5,
              borderRadius: '8px',
              '&:hover': { backgroundColor: '#C62828' },
              '&:disabled': { backgroundColor: 'rgba(229,57,53,0.4)' },
            }}
          >
            {deleting ? 'Deleting…' : 'Delete'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}

export default VideoPlayerPage
