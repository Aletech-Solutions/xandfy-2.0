import { useState, useEffect, useRef } from 'react'
import { MediaCard, CardSkeleton, MediaGrid, PageHeader, c } from '../components/ui'
import { useGridColumns } from '../components/ui'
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

const Search = () => {
  const gridColumns = useGridColumns()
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
    itemsPerRow: gridColumns,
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
        pb: { xs: 15, sm: 14 },
      }}
    >
      <PageHeader title="Search" />

      {/* Search Input - TV Friendly */}
      <Box sx={{ mb: { xs: 3, md: 4 }, maxWidth: 760 }}>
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
                <SearchIcon sx={{ fontSize: 22, color: searchFocused ? c.text : c.text3 }} />
              </InputAdornment>
            ),
          }}
          sx={{
            '& .MuiInputBase-root': {
              height: 52,
              pl: 2,
              backgroundColor: c.surface2,
              borderRadius: '999px',
              border: `1px solid ${searchFocused ? c.borderStrong : c.border}`,
              boxShadow: searchFocused ? `0 0 0 4px ${c.accentSoft}` : 'none',
              transition: 'border-color .15s ease, box-shadow .15s ease',
              '& input': {
                padding: '0 8px',
                color: c.text,
                fontSize: '1rem',
                fontWeight: 500,
                '&::placeholder': {
                  color: c.text3,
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
        <Box>
          <MediaGrid aspect="video">
            {Array.from({ length: 12 }).map((_, i) => (
              <TVCardSkeleton key={i} />
            ))}
          </MediaGrid>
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
            Results ({total > tracks.length ? `${tracks.length} of ${total}` : total})
          </Typography>
          <MediaGrid aspect="video">
            {tracks.map((item, index) => (
              <TVContentCard
                key={`${item.id}-${index}`}
                item={item}
                focused={navigationMode === 'results' && resultsNav.focusedIndex === index}
                onClick={() => handlePlay(item)}
                cardRef={(el) => resultsNav.registerItem(index, el)}
              />
            ))}
          </MediaGrid>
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
          <Typography variant="h5" sx={{ color: '#a1a1aa', fontSize: '1.5rem', mb: 1 }}>
            Start searching
          </Typography>
          <Typography variant="body1" sx={{ color: '#606060', fontSize: '1.1rem' }}>
            Use the search bar above to find your favorite songs, artists, and albums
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
