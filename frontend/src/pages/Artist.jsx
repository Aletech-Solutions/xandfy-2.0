import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import {
  Box,
  Typography,
  CircularProgress,
  Card,
  CardContent,
  Chip,
  Skeleton,
} from '@mui/material'
import {
  MusicNote,
  VideoLibrary,
  PlayArrow,
  Person,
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

// TV-friendly content card component
const TVContentCard = ({ item, focused, onClick, cardRef }) => {
  const isVideo = item.media_type === 'video'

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
        {item.thumbnail_path ? (
          <img
            src={getThumbnailUrl(item)}
            alt={item.title}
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
              background: getGradient(item.id),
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
        {isVideo && item.resolution && (
          <Chip
            label={item.resolution}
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
        {item.duration && (
          <Chip
            label={formatDuration(item.duration)}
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
          {item.title}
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
          {item.artist?.name || item.channel?.name || 'Unknown'}
        </Typography>
        {item.views && (
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ fontSize: '0.85rem', display: 'block', mt: 0.5 }}
          >
            {formatViews(item.views)} views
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

const Artist = () => {
  const { id } = useParams()
  const [artist, setArtist] = useState(null)
  const [tracks, setTracks] = useState([])
  const [loading, setLoading] = useState(true)
  const { playTrack } = usePlayer()
  const navigate = useNavigate()

  useEffect(() => {
    fetchArtist()
  }, [id])

  const fetchArtist = async () => {
    try {
      const [artistResponse, tracksResponse] = await Promise.all([
        api.get(`/artists/${id}`),
        api.get(`/artists/${id}/tracks`),
      ])

      setArtist(artistResponse.data)
      setTracks(tracksResponse.data)
    } catch (error) {
      console.error('Error fetching artist:', error)
    } finally {
      setLoading(false)
    }
  }

  // TV navigation for tracks grid
  const tracksNav = useTVNavigation({
    itemsPerRow: 4,
    totalItems: tracks.length,
    onSelect: (index) => handlePlay(tracks[index]),
    enabled: !loading && tracks.length > 0,
    initialFocus: 0,
  })

  const handlePlay = (item) => {
    if (item.media_type === 'video') {
      navigate(`/video/${item.id}`)
    } else {
      playTrack(item, tracks, tracks.indexOf(item))
    }
  }

  if (loading) {
    return (
      <Box
        sx={{
          minHeight: '100vh',
          backgroundColor: '#0f0f0f',
          pb: 4,
        }}
      >
        {/* Loading Header Skeleton */}
        <Box
          sx={{
            px: 4,
            py: 6,
            borderBottom: '1px solid rgba(255,255,255,0.1)',
            mb: 4,
          }}
        >
          <Skeleton
            variant="circular"
            width={100}
            height={100}
            sx={{ mb: 3, backgroundColor: 'rgba(255,255,255,0.05)' }}
          />
          <Skeleton
            variant="text"
            width="40%"
            height={60}
            sx={{ mb: 2, backgroundColor: 'rgba(255,255,255,0.05)' }}
          />
          <Skeleton
            variant="text"
            width="20%"
            height={30}
            sx={{ backgroundColor: 'rgba(255,255,255,0.05)' }}
          />
        </Box>

        {/* Loading Grid */}
        <Box sx={{ px: 4 }}>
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
      </Box>
    )
  }

  if (!artist) {
    return (
      <Box
        sx={{
          minHeight: '100vh',
          backgroundColor: '#0f0f0f',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Box sx={{ textAlign: 'center' }}>
          <Person sx={{ fontSize: 100, color: '#303030', mb: 2 }} />
          <Typography variant="h5" sx={{ color: '#909090', fontSize: '1.5rem' }}>
            Artist not found
          </Typography>
        </Box>
      </Box>
    )
  }

  return (
    <Box
      sx={{
        minHeight: '100vh',
        backgroundColor: '#0f0f0f',
        pb: { xs: 15, sm: 14 },
      }}
    >
      {/* TV-Optimized Artist Header */}
      <Box
        sx={{
          px: 4,
          py: 6,
          borderBottom: '1px solid rgba(255,255,255,0.1)',
          mb: 4,
          background: 'linear-gradient(180deg, rgba(229,57,53,0.15) 0%, transparent 100%)',
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 3, mb: 3 }}>
          <Box
            sx={{
              width: 100,
              height: 100,
              borderRadius: '50%',
              backgroundColor: '#E53935',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 8px 32px rgba(229,57,53,0.4)',
            }}
          >
            <Person sx={{ fontSize: 60, color: 'white' }} />
          </Box>
          <Box>
            <Typography
              variant="h3"
              sx={{
                fontWeight: 800,
                color: '#fff',
                letterSpacing: '-0.03em',
                fontSize: '3rem',
                mb: 1,
              }}
            >
              {artist.name}
            </Typography>
            <Typography
              variant="h6"
              color="text.secondary"
              sx={{
                fontSize: '1.3rem',
                fontWeight: 500,
              }}
            >
              {tracks.length} {tracks.length === 1 ? 'track' : 'tracks'}
            </Typography>
          </Box>
        </Box>
      </Box>

      {/* Tracks Grid */}
      {tracks.length > 0 ? (
        <Box sx={{ px: 4 }}>
          <Typography
            variant="h5"
            sx={{
              mb: 3,
              fontSize: '1.5rem',
              fontWeight: 700,
              color: '#f0f0f0',
            }}
          >
            All Tracks
          </Typography>
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: 'repeat(4, 1fr)',
              gap: 3,
            }}
          >
            {tracks.map((item, index) => (
              <TVContentCard
                key={`${item.id}-${index}`}
                item={item}
                focused={tracksNav.focusedIndex === index}
                onClick={() => handlePlay(item)}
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
          <MusicNote sx={{ fontSize: 100, color: '#303030', mb: 2 }} />
          <Typography variant="h5" sx={{ color: '#909090', fontSize: '1.5rem' }}>
            No tracks available
          </Typography>
        </Box>
      )}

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
          Use arrow keys to navigate
        </Typography>
        <Typography variant="caption" sx={{ color: '#fff', fontWeight: 600 }}>
          Press Enter to play
        </Typography>
      </Box>
    </Box>
  )
}

export default Artist
