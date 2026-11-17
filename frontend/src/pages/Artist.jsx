import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { MediaCard, CardSkeleton, MediaGrid, TabPill, PageHeader, SectionTitle, c, thumbUrl } from '../components/ui'
import { useGridColumns } from '../components/ui'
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
const TVContentCard = ({ item, ...p }) => <MediaCard item={item} aspect="video" {...p} />
const TVCardSkeleton = () => <CardSkeleton aspect="video" />

const Artist = () => {
  const gridColumns = useGridColumns()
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
    itemsPerRow: gridColumns,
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
          backgroundColor: 'transparent',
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
        <Box>
          <MediaGrid aspect="video">
            {Array.from({ length: 12 }).map((_, i) => (
              <TVCardSkeleton key={i} />
            ))}
          </MediaGrid>
        </Box>
      </Box>
    )
  }

  if (!artist) {
    return (
      <Box
        sx={{
          minHeight: '100vh',
          backgroundColor: 'transparent',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Box sx={{ textAlign: 'center' }}>
          <Person sx={{ fontSize: 100, color: '#303030', mb: 2 }} />
          <Typography variant="h5" sx={{ color: '#a1a1aa', fontSize: '1.5rem' }}>
            Artist not found
          </Typography>
        </Box>
      </Box>
    )
  }

  return (
    <Box
      sx={{
        pb: { xs: 15, sm: 14 },
      }}
    >
      {/* Artist header: round cover from the newest item with artwork */}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 2, md: 3 }, mb: { xs: 3, md: 4 } }}>
        <Box
          sx={{
            width: { xs: 84, md: 128 },
            height: { xs: 84, md: 128 },
            borderRadius: '50%',
            overflow: 'hidden',
            flexShrink: 0,
            backgroundColor: c.surface2,
            display: 'grid',
            placeItems: 'center',
            boxShadow: '0 12px 40px rgba(0,0,0,0.5)',
          }}
        >
          {tracks.find((x) => x.thumbnail_path) ? (
            <img alt="" src={thumbUrl(tracks.find((x) => x.thumbnail_path).id, 320)} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          ) : (
            <Person sx={{ fontSize: 48, color: c.text3 }} />
          )}
        </Box>
        <Box sx={{ minWidth: 0 }}>
          <Typography sx={{ fontSize: 12, fontWeight: 700, letterSpacing: '.08em', textTransform: 'uppercase', color: c.text2, mb: 0.5 }}>
            Artist
          </Typography>
          <Typography component="h1" sx={{ fontSize: { xs: 28, md: 44 }, fontWeight: 800, letterSpacing: '-0.04em', lineHeight: 1.05, color: c.text, wordBreak: 'break-word' }}>
            {artist.name}
          </Typography>
          <Typography sx={{ mt: 0.75, fontSize: 14, color: c.text2 }}>
            {tracks.length} {tracks.length === 1 ? 'item' : 'items'}
          </Typography>
        </Box>
      </Box>

      {/* Tracks Grid */}
      {tracks.length > 0 ? (
        <Box>
          <Typography
            variant="h5"
            sx={{
              mb: 3,
              fontSize: '1.5rem',
              fontWeight: 700,
              color: '#f4f4f5',
            }}
          >
            All Tracks
          </Typography>
          <MediaGrid aspect="video">
            {tracks.map((item, index) => (
              <TVContentCard
                key={`${item.id}-${index}`}
                item={item}
                focused={tracksNav.focusedIndex === index}
                onClick={() => handlePlay(item)}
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
          <MusicNote sx={{ fontSize: 100, color: '#303030', mb: 2 }} />
          <Typography variant="h5" sx={{ color: '#a1a1aa', fontSize: '1.5rem' }}>
            No tracks available
          </Typography>
        </Box>
      )}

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
