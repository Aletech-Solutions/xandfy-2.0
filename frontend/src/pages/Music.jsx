import React, { useState, useEffect, useCallback, useRef } from 'react'
import {
  Box,
  Typography,
  Card,
  CardContent,
  Chip,
  Skeleton,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
} from '@mui/material'
import {
  Search as SearchIcon,
  MusicNote,
  PlayArrow,
  AccessTime,
  Sort as SortIcon,
  Delete as DeleteIcon,
  NavigateBefore,
  NavigateNext,
  CloudUpload as UploadIcon,
  GraphicEq,
} from '@mui/icons-material'
import { useNavigate } from 'react-router-dom'
import api from '../api/axios'
import { usePlayer } from '../contexts/PlayerContext'
import { useTVNavigation } from '../hooks/useTVNavigation'
import UploadModal from '../components/UploadModal'

const getThumbnailUrl = (track) => {
  if (!track.thumbnail_path) return null
  const backendUrl = window.location.origin.replace(':8548', ':8547')
  const token = localStorage.getItem('token')
  return `${backendUrl}/tracks/${track.id}/thumbnail?token=${token}`
}

const formatDuration = (seconds) => {
  if (!seconds) return '0:00'
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = Math.floor(seconds % 60)
  if (h > 0) return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
  return `${m}:${s.toString().padStart(2, '0')}`
}

const PAGE_SIZE = 24

const gradients = [
  'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
  'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)',
  'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)',
  'linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)',
  'linear-gradient(135deg, #fa709a 0%, #fee140 100%)',
  'linear-gradient(135deg, #30cfd0 0%, #330867 100%)',
]

const getGradient = (id) => gradients[id % gradients.length]

// TV-friendly control button component
const TVControlButton = ({ label, value, focused, onClick, buttonRef, icon: Icon }) => (
  <Box
    ref={buttonRef}
    onClick={onClick}
    tabIndex={0}
    sx={{
      px: { xs: 2, sm: 2.5, md: 3 },
      py: { xs: 1.25, sm: 1.5 },
      cursor: 'pointer',
      backgroundColor: focused ? '#E53935' : 'rgba(255,255,255,0.08)',
      borderRadius: '8px',
      transition: 'all 0.2s ease',
      border: focused ? '4px solid #fff' : '4px solid transparent',
      transform: focused ? 'scale(1.05)' : 'scale(1)',
      boxShadow: focused ? '0 4px 20px rgba(229,57,53,0.5)' : 'none',
      outline: 'none',
      display: 'flex',
      alignItems: 'center',
      gap: { xs: 1, sm: 1.5 },
      minWidth: { xs: 120, sm: 140, md: 150 },
      '&:hover': {
        backgroundColor: focused ? '#E53935' : 'rgba(255,255,255,0.12)',
      },
    }}
  >
    {Icon && <Icon sx={{ fontSize: { xs: 18, sm: 20 }, color: '#fff' }} />}
    <Box>
      <Typography
        variant="caption"
        sx={{
          color: focused ? 'rgba(255,255,255,0.8)' : '#909090',
          fontSize: { xs: '0.65rem', sm: '0.7rem' },
          fontWeight: 500,
          display: 'block',
          lineHeight: 1.2,
          mb: 0.25,
        }}
      >
        {label}
      </Typography>
      <Typography
        variant="body2"
        sx={{
          color: '#fff',
          fontWeight: focused ? 700 : 600,
          fontSize: { xs: '0.85rem', sm: '0.9rem', md: '0.95rem' },
          letterSpacing: '-0.01em',
        }}
      >
        {value}
      </Typography>
    </Box>
  </Box>
)

// TV-friendly music card component
const TVMusicCard = ({ track, focused, onClick, cardRef }) => (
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
        paddingTop: '100%',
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
          <MusicNote sx={{ fontSize: { xs: 48, sm: 56, md: 64 }, color: 'rgba(255,255,255,0.7)' }} />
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
            backgroundColor: 'rgba(0,0,0,0.5)',
            animation: 'fadeIn 0.2s ease',
            '@keyframes fadeIn': {
              from: { opacity: 0 },
              to: { opacity: 1 },
            },
          }}
        >
          <PlayArrow
            sx={{
              fontSize: { xs: 56, sm: 60, md: 64 },
              color: 'white',
              filter: 'drop-shadow(0 4px 12px rgba(0,0,0,0.8))',
            }}
          />
        </Box>
      )}

      {/* Duration badge */}
      {track.duration && (
        <Chip
          label={formatDuration(track.duration)}
          size="small"
          sx={{
            position: 'absolute',
            bottom: 10,
            right: 10,
            backgroundColor: 'rgba(0,0,0,0.85)',
            backdropFilter: 'blur(8px)',
            color: 'white',
            fontWeight: 700,
            fontSize: { xs: '0.7rem', sm: '0.75rem', md: '0.8rem' },
            height: { xs: 24, sm: 26 },
          }}
        />
      )}
    </Box>

    <CardContent sx={{ p: { xs: '12px !important', sm: '14px !important', md: '16px !important' } }}>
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
          fontSize: { xs: '0.85rem', sm: '0.95rem', md: '1rem' },
        }}
      >
        {track.title}
      </Typography>
      <Typography
        variant="body2"
        color="text.secondary"
        sx={{
          fontSize: { xs: '0.75rem', sm: '0.85rem', md: '0.95rem' },
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
        }}
      >
        {track.artist?.name || 'Unknown Artist'}
      </Typography>
      {track.album && (
        <Typography
          variant="caption"
          sx={{
            fontSize: { xs: '0.7rem', sm: '0.75rem', md: '0.8rem' },
            color: 'rgba(255,255,255,0.35)',
            display: 'block',
            mt: 0.5,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {track.album.title}
        </Typography>
      )}
    </CardContent>
  </Card>
)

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

// TV-friendly pagination button
const TVPaginationButton = ({ label, focused, onClick, buttonRef, disabled, icon: Icon }) => (
  <Box
    ref={buttonRef}
    onClick={disabled ? undefined : onClick}
    tabIndex={disabled ? -1 : 0}
    sx={{
      px: { xs: 2, sm: 2.5 },
      py: { xs: 1.25, sm: 1.5 },
      cursor: disabled ? 'not-allowed' : 'pointer',
      backgroundColor: focused && !disabled ? '#E53935' : 'rgba(255,255,255,0.08)',
      borderRadius: '8px',
      transition: 'all 0.2s ease',
      border: focused && !disabled ? '4px solid #fff' : '4px solid transparent',
      transform: focused && !disabled ? 'scale(1.05)' : 'scale(1)',
      boxShadow: focused && !disabled ? '0 4px 20px rgba(229,57,53,0.5)' : 'none',
      outline: 'none',
      display: 'flex',
      alignItems: 'center',
      gap: 1,
      opacity: disabled ? 0.3 : 1,
      '&:hover': {
        backgroundColor: !disabled && (focused ? '#E53935' : 'rgba(255,255,255,0.12)'),
      },
    }}
  >
    {Icon && <Icon sx={{ fontSize: { xs: 18, sm: 20 }, color: '#fff' }} />}
    <Typography
      variant="body2"
      sx={{
        color: '#fff',
        fontWeight: focused && !disabled ? 700 : 600,
        fontSize: { xs: '0.85rem', sm: '0.9rem', md: '0.95rem' },
      }}
    >
      {label}
    </Typography>
  </Box>
)

const Music = () => {
  const [tracks, setTracks] = useState([])
  const [total, setTotal] = useState(0)
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [sortBy, setSortBy] = useState('recent')
  const [page, setPage] = useState(1)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [navigationMode, setNavigationMode] = useState('controls') // 'controls', 'tracks', 'pagination'
  const [searchMode, setSearchMode] = useState(false)
  const [searchInput, setSearchInput] = useState('')
  const [uploadModalOpen, setUploadModalOpen] = useState(false)
  const { playTrack } = usePlayer()
  const navigate = useNavigate()
  const controlsScrollRef = useRef(null)

  const fetchTracks = useCallback(async (q, sort, pg) => {
    try {
      setLoading(true)
      const response = await api.get('/tracks/search', {
        params: {
          q,
          media_type: 'audio',
          sort_by: sort,
          limit: PAGE_SIZE,
          skip: (pg - 1) * PAGE_SIZE,
        },
      })
      setTracks(response.data.items || [])
      setTotal(response.data.total || 0)
    } catch (error) {
      console.error('Error fetching music:', error)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchTracks(searchQuery, sortBy, page)
  }, [searchQuery, sortBy, page])

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const response = await api.get('/tracks/stats/audio')
        setStats(response.data)
      } catch (error) {
        console.error('Error fetching music stats:', error)
      }
    }
    fetchStats()
  }, [])

  // Reset page on sort change
  useEffect(() => { setPage(1) }, [sortBy])

  const handleTrackClick = (track) => {
    playTrack(track, tracks, tracks.indexOf(track))
  }

  const formatTotalTime = () => {
    if (!stats) return '0 min'
    if (stats.total_hours >= 1) return `${stats.total_hours}h`
    if (stats.total_minutes > 0) return `${stats.total_minutes} min`
    return '0 min'
  }

  const totalPages = Math.ceil(total / PAGE_SIZE)

  // Sort options
  const sortOptions = [
    { value: 'recent', label: 'Recent' },
    { value: 'title', label: 'Title' },
    { value: 'artist', label: 'Artist' },
  ]

  const getCurrentSortLabel = () => {
    return sortOptions.find(opt => opt.value === sortBy)?.label || 'Recent'
  }

  const cycleSortBy = () => {
    const currentIndex = sortOptions.findIndex(opt => opt.value === sortBy)
    const nextIndex = (currentIndex + 1) % sortOptions.length
    setSortBy(sortOptions[nextIndex].value)
  }

  const handleSearchSubmit = () => {
    setSearchQuery(searchInput)
    setPage(1)
    setSearchMode(false)
    setNavigationMode('tracks')
  }

  const handlePagePrevious = () => {
    if (page > 1) {
      setPage(page - 1)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  const handlePageNext = () => {
    if (page < totalPages) {
      setPage(page + 1)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return
    try {
      setDeleting(true)
      await api.delete(`/tracks/${deleteTarget.id}`)
      setTracks((prev) => prev.filter((t) => t.id !== deleteTarget.id))
      setTotal((prev) => Math.max(0, prev - 1))
      setDeleteTarget(null)
    } catch (err) {
      console.error('Error deleting track:', err)
    } finally {
      setDeleting(false)
    }
  }

  const handleUploadSuccess = (newTrack) => {
    // Refresh tracks list after successful upload
    fetchTracks(searchQuery, sortBy, page)
  }

  // Detect items per row based on screen size
  const [itemsPerRow, setItemsPerRow] = useState(4)

  useEffect(() => {
    const updateItemsPerRow = () => {
      const width = window.innerWidth
      if (width < 600) setItemsPerRow(2) // xs
      else if (width < 900) setItemsPerRow(3) // sm
      else if (width < 1536) setItemsPerRow(4) // md
      else setItemsPerRow(5) // lg
    }

    updateItemsPerRow()
    window.addEventListener('resize', updateItemsPerRow)
    return () => window.removeEventListener('resize', updateItemsPerRow)
  }, [])

  // TV Navigation hooks
  // Control buttons navigation (Search, Sort, Upload)
  const controlsNav = useTVNavigation({
    totalItems: 3, // Search, Sort, Upload
    onSelect: (index) => {
      if (index === 0) {
        // Search - enter search mode
        setSearchMode(true)
      } else if (index === 1) {
        // Sort - cycle through options
        cycleSortBy()
      } else if (index === 2) {
        // Upload - open upload modal
        setUploadModalOpen(true)
      }
    },
    enabled: navigationMode === 'controls' && !searchMode,
    categoryMode: true,
  })

  // Track grid navigation
  const tracksNav = useTVNavigation({
    itemsPerRow,
    totalItems: tracks.length,
    onSelect: (index) => handleTrackClick(tracks[index]),
    enabled: navigationMode === 'tracks',
    initialFocus: 0,
  })

  // Pagination navigation (2 buttons: Previous, Next)
  const paginationNav = useTVNavigation({
    totalItems: 2, // Previous, Next
    onSelect: (index) => {
      if (index === 0) handlePagePrevious()
      else if (index === 1) handlePageNext()
    },
    enabled: navigationMode === 'pagination',
    categoryMode: true,
  })

  // Handle navigation mode switching
  useEffect(() => {
    const handleKeyDown = (e) => {
      // Handle search mode
      if (searchMode) {
        if (e.key === 'Escape') {
          e.preventDefault()
          setSearchMode(false)
          setSearchInput('')
        } else if (e.key === 'Enter') {
          e.preventDefault()
          handleSearchSubmit()
        }
        return
      }

      // Navigation between sections
      if (e.key === 'Escape') {
        e.preventDefault()
        setNavigationMode('controls')
      } else if (e.key === 'ArrowDown') {
        if (navigationMode === 'controls') {
          e.preventDefault()
          setNavigationMode('tracks')
        } else if (navigationMode === 'tracks' && totalPages > 1) {
          // Check if on last row
          const currentRow = Math.floor(tracksNav.focusedIndex / itemsPerRow)
          const totalRows = Math.ceil(tracks.length / itemsPerRow)
          if (currentRow === totalRows - 1) {
            e.preventDefault()
            setNavigationMode('pagination')
          }
        }
      } else if (e.key === 'ArrowUp') {
        if (navigationMode === 'tracks' && tracksNav.focusedIndex < itemsPerRow) {
          e.preventDefault()
          setNavigationMode('controls')
        } else if (navigationMode === 'pagination') {
          e.preventDefault()
          setNavigationMode('tracks')
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [navigationMode, searchMode, tracksNav.focusedIndex, tracks.length, totalPages, itemsPerRow])

  // Handle search input
  const handleSearchInputChange = (e) => {
    setSearchInput(e.target.value)
  }

  return (
    <Box
      sx={{
        minHeight: '100vh',
        backgroundColor: '#0f0f0f',
        pb: { xs: 15, sm: 14 },
      }}
    >
      {/* Header */}
      <Box
        sx={{
          px: { xs: 2, sm: 3, md: 4 },
          py: { xs: 2, sm: 2.5, md: 3 },
          display: 'flex',
          alignItems: 'center',
          gap: 2,
          borderBottom: '1px solid rgba(255,255,255,0.1)',
          mb: { xs: 2, sm: 2.5, md: 3 },
        }}
      >
        <GraphicEq sx={{ fontSize: { xs: 32, sm: 36, md: 40 }, color: '#E53935' }} />
        <Box sx={{ flex: 1 }}>
          <Typography
            sx={{
              fontWeight: 800,
              color: '#fff',
              letterSpacing: '-0.03em',
              fontSize: { xs: '1.5rem', sm: '1.75rem', md: '2.125rem' },
            }}
          >
            Music
          </Typography>
          {!loading && stats && stats.count > 0 && (
            <Box sx={{ display: 'flex', gap: { xs: 2, sm: 3 }, mt: 1, flexWrap: 'wrap' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                <MusicNote sx={{ fontSize: { xs: 16, sm: 18 }, color: '#E53935' }} />
                <Typography variant="body2" color="text.secondary" sx={{ fontSize: { xs: '0.85rem', sm: '0.95rem', md: '1rem' } }}>
                  <strong style={{ color: '#f0f0f0' }}>{stats.count}</strong> track{stats.count !== 1 ? 's' : ''}
                </Typography>
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                <AccessTime sx={{ fontSize: { xs: 16, sm: 18 }, color: '#E53935' }} />
                <Typography variant="body2" color="text.secondary" sx={{ fontSize: { xs: '0.85rem', sm: '0.95rem', md: '1rem' } }}>
                  <strong style={{ color: '#f0f0f0' }}>{formatTotalTime()}</strong> total
                </Typography>
              </Box>
            </Box>
          )}
        </Box>
      </Box>

      {/* Controls Bar */}
      <Box
        ref={controlsScrollRef}
        sx={{
          px: { xs: 2, sm: 3, md: 4 },
          mb: { xs: 2, sm: 3, md: 4 },
          display: 'flex',
          gap: { xs: 1.5, sm: 2 },
          alignItems: 'center',
          flexWrap: 'wrap',
        }}
      >
        {searchMode ? (
          <Box
            sx={{
              flex: 1,
              maxWidth: 600,
              display: 'flex',
              alignItems: 'center',
              gap: 2,
              px: { xs: 2, sm: 2.5, md: 3 },
              py: { xs: 1.5, sm: 2 },
              backgroundColor: '#E53935',
              borderRadius: '8px',
              border: '4px solid #fff',
            }}
          >
            <SearchIcon sx={{ fontSize: { xs: 20, sm: 24 }, color: '#fff' }} />
            <input
              type="text"
              value={searchInput}
              onChange={handleSearchInputChange}
              placeholder="Type to search..."
              autoFocus
              style={{
                flex: 1,
                background: 'transparent',
                border: 'none',
                outline: 'none',
                color: '#fff',
                fontSize: window.innerWidth < 600 ? '0.95rem' : '1.1rem',
                fontWeight: 600,
                fontFamily: 'inherit',
              }}
            />
            <Typography
              variant="caption"
              sx={{
                color: 'rgba(255,255,255,0.8)',
                fontSize: { xs: '0.7rem', sm: '0.85rem' },
                whiteSpace: 'nowrap',
                display: { xs: 'none', sm: 'block' },
              }}
            >
              Press Enter to search | Esc to cancel
            </Typography>
          </Box>
        ) : (
          <>
            <TVControlButton
              label="SEARCH"
              value={searchQuery || 'All Music'}
              focused={navigationMode === 'controls' && controlsNav.focusedIndex === 0}
              onClick={() => setSearchMode(true)}
              buttonRef={(el) => controlsNav.registerItem(0, el)}
              icon={SearchIcon}
            />
            <TVControlButton
              label="SORT BY"
              value={getCurrentSortLabel()}
              focused={navigationMode === 'controls' && controlsNav.focusedIndex === 1}
              onClick={cycleSortBy}
              buttonRef={(el) => controlsNav.registerItem(1, el)}
              icon={SortIcon}
            />
            <TVControlButton
              label="UPLOAD"
              value="Add Music"
              focused={navigationMode === 'controls' && controlsNav.focusedIndex === 2}
              onClick={() => setUploadModalOpen(true)}
              buttonRef={(el) => controlsNav.registerItem(2, el)}
              icon={UploadIcon}
            />
            {totalPages > 1 && (
              <Box
                sx={{
                  ml: 'auto',
                  px: { xs: 2, sm: 2.5, md: 3 },
                  py: { xs: 1.25, sm: 1.5 },
                  backgroundColor: 'rgba(255,255,255,0.08)',
                  borderRadius: '8px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 1,
                }}
              >
                <Typography
                  variant="body2"
                  sx={{
                    color: '#909090',
                    fontSize: { xs: '0.75rem', sm: '0.85rem' },
                  }}
                >
                  Page {page} of {totalPages}
                </Typography>
              </Box>
            )}
          </>
        )}
      </Box>

      {/* Loading */}
      {loading && (
        <Box sx={{ px: { xs: 2, sm: 3, md: 4 } }}>
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: {
                xs: 'repeat(2, 1fr)',
                sm: 'repeat(3, 1fr)',
                md: 'repeat(4, 1fr)',
                lg: 'repeat(5, 1fr)',
              },
              gap: { xs: 2, sm: 2.5, md: 3 },
            }}
          >
            {Array.from({ length: 12 }).map((_, i) => (
              <TVCardSkeleton key={i} />
            ))}
          </Box>
        </Box>
      )}

      {/* Empty State */}
      {!loading && tracks.length === 0 && (
        <Box
          sx={{
            textAlign: 'center',
            py: { xs: 6, sm: 8 },
          }}
        >
          <MusicNote sx={{ fontSize: { xs: 64, sm: 80 }, color: '#444', mb: 2 }} />
          <Typography variant="h5" color="text.secondary" gutterBottom sx={{ fontSize: { xs: '1.25rem', sm: '1.5rem' } }}>
            No music found
          </Typography>
          <Typography variant="body1" color="text.secondary" sx={{ fontSize: { xs: '0.9rem', sm: '1rem' } }}>
            {searchQuery ? 'Try a different search term' : 'Upload music to get started'}
          </Typography>
        </Box>
      )}

      {/* Music Grid */}
      {!loading && tracks.length > 0 && (
        <Box sx={{ px: { xs: 2, sm: 3, md: 4 } }}>
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: {
                xs: 'repeat(2, 1fr)',
                sm: 'repeat(3, 1fr)',
                md: 'repeat(4, 1fr)',
                lg: 'repeat(5, 1fr)',
              },
              gap: { xs: 2, sm: 2.5, md: 3 },
            }}
          >
            {tracks.map((track, index) => (
              <TVMusicCard
                key={track.id}
                track={track}
                focused={navigationMode === 'tracks' && tracksNav.focusedIndex === index}
                onClick={() => handleTrackClick(track)}
                cardRef={(el) => tracksNav.registerItem(index, el)}
              />
            ))}
          </Box>
        </Box>
      )}

      {/* Pagination Controls */}
      {!loading && totalPages > 1 && (
        <Box
          sx={{
            px: { xs: 2, sm: 3, md: 4 },
            mt: { xs: 3, sm: 4 },
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            gap: { xs: 2, sm: 3 },
            flexWrap: 'wrap',
          }}
        >
          <TVPaginationButton
            label="Previous"
            focused={navigationMode === 'pagination' && paginationNav.focusedIndex === 0}
            onClick={handlePagePrevious}
            buttonRef={(el) => paginationNav.registerItem(0, el)}
            disabled={page === 1}
            icon={NavigateBefore}
          />
          <Box
            sx={{
              px: { xs: 2, sm: 2.5, md: 3 },
              py: { xs: 1.25, sm: 1.5 },
              backgroundColor: 'rgba(255,255,255,0.08)',
              borderRadius: '8px',
              minWidth: { xs: 150, sm: 200 },
              textAlign: 'center',
            }}
          >
            <Typography
              variant="body1"
              sx={{
                color: '#f0f0f0',
                fontWeight: 600,
                fontSize: { xs: '0.9rem', sm: '1rem' },
              }}
            >
              {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, total)} of {total}
            </Typography>
          </Box>
          <TVPaginationButton
            label="Next"
            focused={navigationMode === 'pagination' && paginationNav.focusedIndex === 1}
            onClick={handlePageNext}
            buttonRef={(el) => paginationNav.registerItem(1, el)}
            disabled={page === totalPages}
            icon={NavigateNext}
          />
        </Box>
      )}

      {/* Navigation hint - Hide on mobile */}
      <Box
        sx={{
          display: { xs: 'none', md: 'block' },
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
          Press Enter to select | Esc to go back
        </Typography>
      </Box>

      {/* Delete confirmation dialog */}
      <Dialog open={!!deleteTarget} onClose={() => setDeleteTarget(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Delete track?</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary">
            <strong style={{ color: '#f0f0f0' }}>{deleteTarget?.title}</strong> will be permanently removed from your library and deleted from disk. This cannot be undone.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteTarget(null)} disabled={deleting}>Cancel</Button>
          <Button
            onClick={handleDeleteConfirm}
            color="error"
            variant="contained"
            disabled={deleting}
          >
            {deleting ? 'Deleting…' : 'Delete'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Upload Modal */}
      <UploadModal
        open={uploadModalOpen}
        onClose={() => setUploadModalOpen(false)}
        onUploadSuccess={handleUploadSuccess}
      />
    </Box>
  )
}

export default Music
