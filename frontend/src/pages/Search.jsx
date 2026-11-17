import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Box,
  TextField,
  InputAdornment,
  Typography,
  CircularProgress,
  Card,
  CardContent,
  Chip,
  Skeleton,
} from '@mui/material'
import {
  Search as SearchIcon,
  MusicNote,
  VideoLibrary,
  PlayArrow,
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

const Search = () => {
  const [query, setQuery] = useState('')
  const [tracks, setTracks] = useState([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [searched, setSearched] = useState(false)
  const [navigationMode, setNavigationMode] = useState('search') // 'search' or 'results'
  const [searchFocused, setSearchFocused] = useState(true)
  const searchInputRef = useRef(null)
  const { playTrack } = usePlayer()
  const navigate = useNavigate()

  const handleSearch = async (searchQuery) => {
    if (!searchQuery.trim()) {
      setTracks([])
      setTotal(0)
      setSearched(false)
      return
    }

    setLoading(true)
    try {
      const response = await api.get(`/tracks/search?q=${encodeURIComponent(searchQuery)}&limit=100`)
      // Handle paginated response
      const data = response.data
      setTracks(data.items || data) // Support both paginated and array response
      setTotal(data.total || (data.items ? data.items.length : data.length))
      setSearched(true)
    } catch (error) {
      console.error('Error searching tracks:', error)
      setTracks([])
      setTotal(0)
    } finally {
      setLoading(false)
    }
  }

  const handleInputChange = (e) => {
    const value = e.target.value
    setQuery(value)

    const timeoutId = setTimeout(() => {
      handleSearch(value)
    }, 500)

    return () => clearTimeout(timeoutId)
  }

  // Results grid navigation (4 items per row)
  const resultsNav = useTVNavigation({
    itemsPerRow: 4,
    totalItems: tracks.length,
    onSelect: (index) => handlePlay(tracks[index]),
    enabled: navigationMode === 'results',
    initialFocus: 0,
  })

  // Handle navigation mode switching
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' || (e.key === 'ArrowUp' && navigationMode === 'results' && resultsNav.focusedIndex < 4)) {
        e.preventDefault()
        setNavigationMode('search')
        setSearchFocused(true)
        if (searchInputRef.current) {
          searchInputRef.current.focus()
        }
      } else if (e.key === 'ArrowDown' && navigationMode === 'search' && tracks.length > 0) {
        e.preventDefault()
        setNavigationMode('results')
        setSearchFocused(false)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [navigationMode, resultsNav.focusedIndex, tracks.length])

  // Auto-focus search input on mount
  useEffect(() => {
    if (searchInputRef.current) {
      searchInputRef.current.focus()
    }
  }, [])

  const handlePlay = (item) => {
    if (item.media_type === 'video') {
      navigate(`/video/${item.id}`)
    } else {
      playTrack(item, tracks, tracks.indexOf(item))
    }
  }

  return (
    <Box
      sx={{
        minHeight: '100vh',
        backgroundColor: '#0f0f0f',
        pb: { xs: 15, sm: 14 },
      }}
    >
      {/* TV Header */}
      <Box
        sx={{
          px: 4,
          py: 3,
          display: 'flex',
          alignItems: 'center',
          gap: 2,
          borderBottom: '1px solid rgba(255,255,255,0.1)',
          mb: 4,
        }}
      >
        <SearchIcon sx={{ fontSize: 40, color: '#E53935' }} />
        <Typography
          variant="h4"
          sx={{
            fontWeight: 800,
            color: '#fff',
            letterSpacing: '-0.03em',
          }}
        >
          Search
        </Typography>
      </Box>

      {/* Search Input - TV Friendly */}
      <Box sx={{ px: 4, mb: 4 }}>
        <TextField
          inputRef={searchInputRef}
          fullWidth
          placeholder="Search for songs, artists, or albums..."
          value={query}
          onChange={handleInputChange}
          onFocus={() => setSearchFocused(true)}
          onBlur={() => setSearchFocused(false)}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon sx={{ fontSize: 32, color: searchFocused ? '#E53935' : '#909090' }} />
              </InputAdornment>
            ),
          }}
          sx={{
            '& .MuiInputBase-root': {
              minHeight: 72,
              fontSize: '1.5rem',
              backgroundColor: '#1a1a1a',
              borderRadius: '12px',
              border: searchFocused ? '4px solid #E53935' : '4px solid rgba(255,255,255,0.1)',
              transition: 'all 0.2s ease',
              boxShadow: searchFocused
                ? '0 8px 32px rgba(229,57,53,0.4), 0 0 0 2px rgba(255,255,255,0.2)'
                : '0 2px 8px rgba(0,0,0,0.3)',
              transform: searchFocused ? 'scale(1.02)' : 'scale(1)',
              '&:hover': {
                borderColor: searchFocused ? '#E53935' : 'rgba(255,255,255,0.2)',
              },
              '& input': {
                padding: '16px 12px',
                color: '#fff',
                fontSize: '1.5rem',
                fontWeight: 500,
                '&::placeholder': {
                  color: '#707070',
                  opacity: 1,
                },
              },
            },
            '& .MuiOutlinedInput-notchedOutline': {
              border: 'none',
            },
          }}
        />
      </Box>

      {/* Loading State */}
      {loading && (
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
      )}

      {/* No Results */}
      {!loading && searched && tracks.length === 0 && (
        <Box
          sx={{
            textAlign: 'center',
            py: 8,
          }}
        >
          <SearchIcon sx={{ fontSize: 80, color: '#303030', mb: 2 }} />
          <Typography variant="h5" color="text.secondary" sx={{ fontSize: '1.5rem' }}>
            No tracks found
          </Typography>
          <Typography variant="body1" color="text.secondary" sx={{ mt: 1, fontSize: '1.1rem' }}>
            Try searching with different keywords
          </Typography>
        </Box>
      )}

      {/* Search Results Grid */}
      {!loading && tracks.length > 0 && (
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
            Results ({total > tracks.length ? `${tracks.length} of ${total}` : total})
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
                focused={navigationMode === 'results' && resultsNav.focusedIndex === index}
                onClick={() => handlePlay(item)}
                cardRef={(el) => resultsNav.registerItem(index, el)}
              />
            ))}
          </Box>
        </Box>
      )}

      {/* Empty State - No Search Yet */}
      {!loading && !searched && (
        <Box
          sx={{
            textAlign: 'center',
            py: 8,
          }}
        >
          <SearchIcon sx={{ fontSize: 100, color: '#303030', mb: 3 }} />
          <Typography variant="h5" sx={{ color: '#909090', fontSize: '1.5rem', mb: 1 }}>
            Start searching
          </Typography>
          <Typography variant="body1" sx={{ color: '#606060', fontSize: '1.1rem' }}>
            Use the search bar above to find your favorite songs, artists, and albums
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
          {navigationMode === 'search'
            ? 'Press ↓ to navigate results'
            : 'Press ↑/↓/←/→ to navigate • ESC to search'}
        </Typography>
        <Typography variant="caption" sx={{ color: '#fff', fontWeight: 600 }}>
          Press Enter to select
        </Typography>
      </Box>
    </Box>
  )
}

export default Search
