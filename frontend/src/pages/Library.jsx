import { useState, useEffect, useRef } from 'react'
import {
  Box,
  Typography,
  Card,
  CardContent,
  CircularProgress,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Alert,
  Snackbar,
  Skeleton,
} from '@mui/material'
import {
  Add as AddIcon,
  QueueMusic,
  FolderOpen as ScanIcon,
  PlayArrow,
} from '@mui/icons-material'
import { useNavigate } from 'react-router-dom'
import { CardSkeleton, MediaGrid, PageHeader, c, focusRing, thumbUrl } from '../components/ui'
import api from '../api/axios'
import { useTVNavigation } from '../hooks/useTVNavigation'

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

const getGradientForItem = (id) => gradients[id % gradients.length]

// Shared, restyled building blocks (components/ui)
const TVActionButton = ({ icon, label, onClick, focused, buttonRef, disabled = false, loading = false }) => (
  <Box
    ref={buttonRef}
    onClick={disabled ? undefined : onClick}
    tabIndex={0}
    role="button"
    onKeyDown={(e) => !disabled && e.key === 'Enter' && onClick?.()}
    sx={{
      display: 'inline-flex', alignItems: 'center', gap: 1, height: 40, px: 1.75, borderRadius: '999px',
      cursor: disabled ? 'default' : 'pointer', backgroundColor: c.surface2, border: `1px solid ${c.border}`,
      color: c.text, fontSize: 14, fontWeight: 600, opacity: disabled && !loading ? 0.4 : 1,
      transition: 'background-color .15s ease', '&:hover': { backgroundColor: disabled ? c.surface2 : c.surface3 },
      '& svg': { fontSize: '19px !important', color: `${c.text2} !important` },
      ...focusRing(focused),
    }}
  >
    {loading ? <CircularProgress size={16} sx={{ color: c.text2 }} /> : icon}
    {label}
  </Box>
)

// Playlist tile: 2x2 artwork mosaic (or a soft gradient), name, count
const TVPlaylistCard = ({ playlist, focused, onClick, cardRef }) => {
  const covers = playlist.cover_track_ids || []
  return (
    <Box
      ref={cardRef}
      onClick={onClick}
      tabIndex={0}
      role="button"
      onKeyDown={(e) => e.key === 'Enter' && onClick?.()}
      sx={{ cursor: 'pointer', outline: 'none', minWidth: 0, '&:hover .pl-art': { transform: 'translateY(-2px)', boxShadow: '0 14px 34px rgba(0,0,0,0.5)' } }}
    >
      <Box
        className="pl-art"
        sx={{
          aspectRatio: '1 / 1',
          borderRadius: '14px',
          overflow: 'hidden',
          background: covers.length ? c.surface2 : getGradientForItem(playlist.id),
          display: 'grid',
          gridTemplateColumns: covers.length >= 4 ? '1fr 1fr' : '1fr',
          gridTemplateRows: covers.length >= 4 ? '1fr 1fr' : '1fr',
          placeItems: covers.length ? 'stretch' : 'center',
          transition: 'transform .2s ease, box-shadow .2s ease',
          boxShadow: '0 6px 20px rgba(0,0,0,0.3)',
          ...focusRing(focused),
        }}
      >
        {covers.length ? (
          (covers.length >= 4 ? covers.slice(0, 4) : covers.slice(0, 1)).map((id) => (
            <img key={id} loading="lazy" decoding="async" alt="" src={thumbUrl(id, 320)} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
          ))
        ) : (
          <QueueMusic sx={{ fontSize: 48, color: 'rgba(255,255,255,0.85)' }} />
        )}
      </Box>
      <Typography noWrap sx={{ mt: 1.25, fontSize: 14.5, fontWeight: 600, color: c.text }}>{playlist.name}</Typography>
      <Typography noWrap sx={{ mt: 0.25, fontSize: 13, color: c.text2 }}>
        {playlist.track_count != null ? `${playlist.track_count} ${playlist.track_count === 1 ? 'item' : 'items'}` : 'Playlist'}
        {playlist.is_personal ? '' : ' · Shared'}
      </Typography>
    </Box>
  )
}

const TVPlaylistSkeleton = () => <CardSkeleton aspect="square" />

const Library = () => {
  const [playlists, setPlaylists] = useState([])
  const [loading, setLoading] = useState(true)
  const [openCreate, setOpenCreate] = useState(false)
  const [newPlaylistName, setNewPlaylistName] = useState('')
  const [scanning, setScanning] = useState(false)
  const [scanResult, setScanResult] = useState(null)
  const [snackbarOpen, setSnackbarOpen] = useState(false)
  const [navigationMode, setNavigationMode] = useState('actions') // 'actions' or 'playlists'
  const navigate = useNavigate()
  const actionButtonsRef = useRef(null)

  useEffect(() => {
    fetchPlaylists()
  }, [])

  const fetchPlaylists = async () => {
    try {
      const response = await api.get('/playlists')
      setPlaylists(response.data)
    } catch (error) {
      console.error('Error fetching playlists:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleCreatePlaylist = async () => {
    try {
      await api.post('/playlists', {
        name: newPlaylistName,
        is_personal: true,
      })
      
      setNewPlaylistName('')
      setOpenCreate(false)
      fetchPlaylists()
    } catch (error) {
      console.error('Error creating playlist:', error)
    }
  }

  const handleScanFolder = async () => {
    setScanning(true)
    setScanResult(null)
    
    try {
      const response = await api.post('/scanner/scan')
      console.log('Scan completed:', response.data)
      
      setScanResult(response.data)
      setSnackbarOpen(true)
      
      // Refresh playlists after scan in case new tracks were added
      fetchPlaylists()
    } catch (error) {
      console.error('Error scanning folder:', error)
      setScanResult({
        message: 'Scan failed',
        error: error.response?.data?.detail || error.message
      })
      setSnackbarOpen(true)
    } finally {
      setScanning(false)
    }
  }

  const handleCloseSnackbar = () => {
    setSnackbarOpen(false)
  }

  // Action buttons (Scan Folder, New Playlist)
  const actionButtons = [
    { id: 'scan', icon: <ScanIcon sx={{ fontSize: { xs: 20, sm: 24 }, color: '#fff' }} />, label: scanning ? 'Scanning...' : 'Scan Folder', onClick: handleScanFolder, disabled: scanning, loading: scanning },
    { id: 'create', icon: <AddIcon sx={{ fontSize: { xs: 20, sm: 24 }, color: '#fff' }} />, label: 'New Playlist', onClick: () => setOpenCreate(true), disabled: false, loading: false },
  ]

  // Action buttons navigation
  const actionNav = useTVNavigation({
    totalItems: actionButtons.length,
    onSelect: (index) => {
      if (!actionButtons[index].disabled) {
        actionButtons[index].onClick()
      }
    },
    enabled: navigationMode === 'actions',
    categoryMode: true,
  })

  // Detect items per row based on screen size (mirrors the grid's responsive columns)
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

  // Playlists grid navigation
  const playlistNav = useTVNavigation({
    itemsPerRow,
    totalItems: playlists.length,
    onSelect: (index) => {
      navigate(`/playlist/${playlists[index].id}`)
    },
    enabled: navigationMode === 'playlists',
    initialFocus: 0,
  })

  // Handle navigation mode switching
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' || (e.key === 'ArrowUp' && navigationMode === 'playlists' && playlistNav.focusedIndex < itemsPerRow)) {
        e.preventDefault()
        setNavigationMode('actions')
      } else if (e.key === 'ArrowDown' && navigationMode === 'actions') {
        e.preventDefault()
        if (playlists.length > 0) {
          setNavigationMode('playlists')
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [navigationMode, playlistNav.focusedIndex, playlists.length, itemsPerRow])

  return (
    <Box
      sx={{
        pb: { xs: 15, sm: 14 },
      }}
    >
      <PageHeader title="Your library" meta={!loading ? `${playlists.length} ${playlists.length === 1 ? 'playlist' : 'playlists'}` : null} />

      {/* Action Buttons */}
      <Box
        ref={actionButtonsRef}
        sx={{
          mb: { xs: 2.5, md: 3.5 },
          display: 'flex',
          gap: 1,
          flexWrap: 'wrap',
        }}
      >
        {actionButtons.map((button, index) => (
          <TVActionButton
            key={button.id}
            icon={button.icon}
            label={button.label}
            onClick={button.onClick}
            focused={navigationMode === 'actions' && actionNav.focusedIndex === index}
            buttonRef={(el) => actionNav.registerItem(index, el)}
            disabled={button.disabled}
            loading={button.loading}
          />
        ))}
      </Box>

      {/* Playlists Grid */}
      <Box>
        {loading ? (
          <MediaGrid>
            {Array.from({ length: 8 }).map((_, i) => (
              <TVPlaylistSkeleton key={i} />
            ))}
          </MediaGrid>
        ) : playlists.length > 0 ? (
          <MediaGrid>
            {playlists.map((playlist, index) => (
              <TVPlaylistCard
                key={playlist.id}
                playlist={playlist}
                focused={navigationMode === 'playlists' && playlistNav.focusedIndex === index}
                onClick={() => navigate(`/playlist/${playlist.id}`)}
                cardRef={(el) => playlistNav.registerItem(index, el)}
              />
            ))}
          </MediaGrid>
        ) : (
          <Box
            sx={{
              textAlign: 'center',
              py: { xs: 6, sm: 8 },
            }}
          >
            <Typography variant="h5" color="text.secondary" sx={{ fontSize: { xs: '1.25rem', sm: '1.5rem' } }}>
              No playlists yet. Create one to get started!
            </Typography>
          </Box>
        )}
      </Box>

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
          Press Enter to select • ESC to go back
        </Typography>
      </Box>

      {/* Create Playlist Dialog */}
      <Dialog
        open={openCreate}
        onClose={() => setOpenCreate(false)}
        maxWidth="sm"
        fullWidth
        PaperProps={{
          sx: {
            backgroundColor: '#1c1c21',
            borderRadius: '16px',
            border: '1px solid rgba(255,255,255,0.1)',
          },
        }}
      >
        <DialogTitle
          sx={{
            color: '#fff',
            fontSize: '1.5rem',
            fontWeight: 700,
            borderBottom: '1px solid rgba(255,255,255,0.1)',
            pb: 2,
          }}
        >
          Create New Playlist
        </DialogTitle>
        <DialogContent sx={{ pt: 3 }}>
          <TextField
            fullWidth
            label="Playlist Name"
            value={newPlaylistName}
            onChange={(e) => setNewPlaylistName(e.target.value)}
            margin="normal"
            autoFocus
            onKeyDown={(e) => {
              if (e.key === 'Enter' && newPlaylistName.trim()) {
                handleCreatePlaylist()
              }
            }}
            sx={{
              '& .MuiInputBase-root': {
                fontSize: '1.1rem',
                color: '#fff',
              },
              '& .MuiInputLabel-root': {
                fontSize: '1rem',
              },
              '& .MuiOutlinedInput-root': {
                '& fieldset': {
                  borderColor: 'rgba(255,255,255,0.2)',
                },
                '&:hover fieldset': {
                  borderColor: 'rgba(255,255,255,0.3)',
                },
                '&.Mui-focused fieldset': {
                  borderColor: '#ef4444',
                },
              },
            }}
          />
        </DialogContent>
        <DialogActions sx={{ p: 3, pt: 2 }}>
          <Box
            onClick={() => setOpenCreate(false)}
            sx={{
              px: 3,
              py: 1.5,
              cursor: 'pointer',
              borderRadius: '8px',
              backgroundColor: 'rgba(255,255,255,0.08)',
              transition: 'all 0.2s ease',
              '&:hover': {
                backgroundColor: 'rgba(255,255,255,0.12)',
              },
            }}
          >
            <Typography sx={{ color: '#fff', fontWeight: 600 }}>Cancel</Typography>
          </Box>
          <Box
            onClick={handleCreatePlaylist}
            sx={{
              px: 3,
              py: 1.5,
              cursor: newPlaylistName.trim() ? 'pointer' : 'not-allowed',
              borderRadius: '8px',
              backgroundColor: newPlaylistName.trim() ? '#ef4444' : 'rgba(239,68,68,0.3)',
              opacity: newPlaylistName.trim() ? 1 : 0.5,
              transition: 'all 0.2s ease',
              '&:hover': {
                backgroundColor: newPlaylistName.trim() ? '#dc2626' : 'rgba(239,68,68,0.3)',
              },
            }}
          >
            <Typography sx={{ color: '#fff', fontWeight: 600 }}>Create</Typography>
          </Box>
        </DialogActions>
      </Dialog>

      {/* Scan Result Snackbar */}
      <Snackbar
        open={snackbarOpen}
        autoHideDuration={6000}
        onClose={handleCloseSnackbar}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert
          onClose={handleCloseSnackbar}
          severity={scanResult?.error ? 'error' : 'success'}
          sx={{
            width: '100%',
            fontSize: '1rem',
            backgroundColor: scanResult?.error ? '#dc2626' : '#2e7d32',
            color: '#fff',
            '& .MuiAlert-icon': {
              color: '#fff',
            },
          }}
        >
          {scanResult?.error ? (
            <>
              <strong>Scan Failed:</strong> {scanResult.error}
            </>
          ) : (
            <>
              <strong>Scan Completed!</strong>
              {scanResult?.stats && (
                <Box component="span" sx={{ display: 'block', mt: 0.5, fontSize: '0.875rem' }}>
                  New files: {scanResult.stats.new_files} |
                  Skipped: {scanResult.stats.skipped_files} |
                  Total in DB: {scanResult.stats.total_in_db + scanResult.stats.new_files}
                </Box>
              )}
            </>
          )}
        </Alert>
      </Snackbar>
    </Box>
  )
}

export default Library
