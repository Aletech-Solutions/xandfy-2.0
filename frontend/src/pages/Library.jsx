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

// TV-friendly action button component
const TVActionButton = ({ icon, label, onClick, focused, buttonRef, disabled = false, loading = false }) => (
  <Box
    ref={buttonRef}
    onClick={disabled ? undefined : onClick}
    tabIndex={0}
    sx={{
      display: 'flex',
      alignItems: 'center',
      gap: { xs: 1, sm: 1.5 },
      px: { xs: 2, sm: 2.5, md: 3 },
      py: { xs: 1.5, sm: 2 },
      cursor: disabled ? 'not-allowed' : 'pointer',
      backgroundColor: disabled ? 'rgba(255,255,255,0.03)' : 'rgba(255,255,255,0.08)',
      borderRadius: '8px',
      border: focused ? '4px solid #E53935' : '4px solid transparent',
      transition: 'all 0.2s ease',
      transform: focused ? 'scale(1.08)' : 'scale(1)',
      boxShadow: focused
        ? '0 8px 32px rgba(229,57,53,0.5), 0 0 0 2px rgba(255,255,255,0.3)'
        : '0 2px 8px rgba(0,0,0,0.3)',
      outline: 'none',
      opacity: disabled ? 0.5 : 1,
      '&:hover': {
        backgroundColor: disabled ? 'rgba(255,255,255,0.03)' : 'rgba(255,255,255,0.12)',
        transform: focused ? 'scale(1.08)' : 'scale(1.02)',
      },
    }}
  >
    {loading ? (
      <CircularProgress size={24} sx={{ color: '#fff' }} />
    ) : (
      icon
    )}
    <Typography
      variant="body1"
      sx={{
        color: '#fff',
        fontWeight: focused ? 700 : 600,
        fontSize: { xs: '0.9rem', sm: '1rem', md: '1.1rem' },
        letterSpacing: '-0.01em',
        whiteSpace: 'nowrap',
      }}
    >
      {label}
    </Typography>
  </Box>
)

// TV-friendly playlist card component
const TVPlaylistCard = ({ playlist, focused, onClick, cardRef }) => (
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
        paddingTop: '100%',
        backgroundColor: '#0a0a0a',
        overflow: 'hidden',
        borderRadius: '8px 8px 0 0',
      }}
    >
      <Box
        sx={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: getGradientForItem(playlist.id),
        }}
      >
        <QueueMusic
          sx={{
            fontSize: { xs: 48, sm: 64, md: 80 },
            color: 'rgba(255,255,255,0.8)',
            filter: 'drop-shadow(0 4px 12px rgba(0,0,0,0.6))',
          }}
        />
      </Box>

      {/* Play overlay on focus */}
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
              fontSize: { xs: 48, sm: 56, md: 64 },
              color: 'white',
              filter: 'drop-shadow(0 4px 12px rgba(0,0,0,0.8))',
            }}
          />
        </Box>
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
        {playlist.name}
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
        {playlist.is_personal ? 'Private' : 'Public'}
      </Typography>
    </CardContent>
  </Card>
)

// Loading skeleton for TV playlist cards
const TVPlaylistSkeleton = () => (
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
        minHeight: '100vh',
        backgroundColor: '#0f0f0f',
        pb: { xs: 15, sm: 14 },
      }}
    >
      {/* TV Header */}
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
        <QueueMusic sx={{ fontSize: { xs: 32, sm: 36, md: 40 }, color: '#E53935' }} />
        <Typography
          sx={{
            fontWeight: 800,
            color: '#fff',
            letterSpacing: '-0.03em',
            fontSize: { xs: '1.5rem', sm: '1.75rem', md: '2.125rem' },
          }}
        >
          Your Library
        </Typography>
      </Box>

      {/* Action Buttons */}
      <Box
        ref={actionButtonsRef}
        sx={{
          px: { xs: 2, sm: 3, md: 4 },
          mb: { xs: 2, sm: 3, md: 4 },
          display: 'flex',
          gap: { xs: 1.5, sm: 2 },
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
      <Box sx={{ px: { xs: 2, sm: 3, md: 4 } }}>
        {loading ? (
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
            {Array.from({ length: 8 }).map((_, i) => (
              <TVPlaylistSkeleton key={i} />
            ))}
          </Box>
        ) : playlists.length > 0 ? (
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
            {playlists.map((playlist, index) => (
              <TVPlaylistCard
                key={playlist.id}
                playlist={playlist}
                focused={navigationMode === 'playlists' && playlistNav.focusedIndex === index}
                onClick={() => navigate(`/playlist/${playlist.id}`)}
                cardRef={(el) => playlistNav.registerItem(index, el)}
              />
            ))}
          </Box>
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
            backgroundColor: '#1a1a1a',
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
                  borderColor: '#E53935',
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
              backgroundColor: newPlaylistName.trim() ? '#E53935' : 'rgba(229,57,53,0.3)',
              opacity: newPlaylistName.trim() ? 1 : 0.5,
              transition: 'all 0.2s ease',
              '&:hover': {
                backgroundColor: newPlaylistName.trim() ? '#d32f2f' : 'rgba(229,57,53,0.3)',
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
            backgroundColor: scanResult?.error ? '#d32f2f' : '#2e7d32',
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
