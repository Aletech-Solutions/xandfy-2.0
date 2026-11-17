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
  SmartDisplayRounded,
  GraphicEqRounded,
} from '@mui/icons-material'
import { useNavigate } from 'react-router-dom'
import { MediaCard, CardSkeleton, MediaGrid, ControlButton, PaginationButton, PageHeader, Dot, c } from '../components/ui'
import api from '../api/axios'
import { usePlayer } from '../contexts/PlayerContext'
import { useTVNavigation } from '../hooks/useTVNavigation'
import UploadModal from '../components/UploadModal'

const getThumbnailUrl = (track) => {
  if (!track.thumbnail_path) return null
  const backendUrl = window.location.origin.replace(':8548', ':8547')
  const token = localStorage.getItem('token')
  return `${backendUrl}/tracks/${track.id}/thumbnail?token=${token}&w=480`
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

// Shared, restyled building blocks (components/ui)
const TVControlButton = ControlButton
const TVMusicCard = ({ track, ...p }) => <MediaCard item={track} aspect="square" subtitle={[track.artist?.name, track.album?.title].filter(Boolean).join(' · ') || 'Unknown artist'} {...p} />
const TVCardSkeleton = () => <CardSkeleton aspect="square" />
const TVPaginationButton = PaginationButton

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
        pb: { xs: 15, sm: 14 },
      }}
    >
      <PageHeader
        title="Music"
        icon={GraphicEqRounded}
        meta={
          !loading && stats && stats.count > 0 ? (
            <>
              <span>{stats.count.toLocaleString()} track{stats.count !== 1 ? 's' : ''}</span>
              <Dot />
              <span>{formatTotalTime()}</span>
            </>
          ) : null
        }
      />

      {/* Controls Bar */}
      <Box
        ref={controlsScrollRef}
        sx={{
          mb: { xs: 2.5, md: 3.5 },
          display: 'flex',
          gap: 1,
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
              height: 44,
              px: 2,
              backgroundColor: c.surface2,
              borderRadius: '999px',
              border: `1px solid ${c.borderStrong}`,
            }}
          >
            <SearchIcon sx={{ fontSize: 20, color: c.text2 }} />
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
                fontSize: '0.95rem',
                fontWeight: 500,
                fontFamily: 'inherit',
              }}
            />
            <Typography
              variant="caption"
              sx={{
                color: c.text3,
                fontSize: '0.78rem',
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
              label="Search"
              value={searchQuery || 'All Music'}
              focused={navigationMode === 'controls' && controlsNav.focusedIndex === 0}
              onClick={() => setSearchMode(true)}
              buttonRef={(el) => controlsNav.registerItem(0, el)}
              icon={SearchIcon}
            />
            <TVControlButton
              label="Sort"
              value={getCurrentSortLabel()}
              focused={navigationMode === 'controls' && controlsNav.focusedIndex === 1}
              onClick={cycleSortBy}
              buttonRef={(el) => controlsNav.registerItem(1, el)}
              icon={SortIcon}
            />
            <TVControlButton
              label=""
              value="Add Music"
              focused={navigationMode === 'controls' && controlsNav.focusedIndex === 2}
              onClick={() => setUploadModalOpen(true)}
              buttonRef={(el) => controlsNav.registerItem(2, el)}
              icon={UploadIcon}
            />
            {totalPages > 1 && (
              <Box sx={{ ml: 'auto' }}>
                <Typography
                  variant="body2"
                  sx={{
                    color: c.text3,
                    fontSize: '0.85rem',
                    fontVariantNumeric: 'tabular-nums',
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
        <Box>
          <MediaGrid aspect="square">
            {Array.from({ length: 12 }).map((_, i) => (
              <TVCardSkeleton key={i} />
            ))}
          </MediaGrid>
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
          <MusicNote sx={{ fontSize: { xs: 64, sm: 80 }, color: '#3f3f46', mb: 2 }} />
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
        <Box>
          <MediaGrid aspect="square">
            {tracks.map((track, index) => (
              <TVMusicCard
                key={track.id}
                track={track}
                focused={navigationMode === 'tracks' && tracksNav.focusedIndex === index}
                onClick={() => handleTrackClick(track)}
                cardRef={(el) => tracksNav.registerItem(index, el)}
              />
            ))}
          </MediaGrid>
        </Box>
      )}

      {/* Pagination Controls */}
      {!loading && totalPages > 1 && (
        <Box
          sx={{
            mt: { xs: 4, sm: 5 },
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            gap: 1.5,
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
              px: 2,
              minWidth: { xs: 130, sm: 170 },
              textAlign: 'center',
            }}
          >
            <Typography
              variant="body1"
              sx={{
                color: c.text2,
                fontWeight: 500,
                fontSize: '0.9rem',
                fontVariantNumeric: 'tabular-nums',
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
      <Box className="tv-hint"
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
        <Typography variant="caption" sx={{ color: '#a1a1aa', display: 'block', mb: 0.5 }}>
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
            <strong style={{ color: '#f4f4f5' }}>{deleteTarget?.title}</strong> will be permanently removed from your library and deleted from disk. This cannot be undone.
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
