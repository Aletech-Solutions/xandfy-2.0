import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import {
  Box,
  Typography,
  LinearProgress,
  List,
  ListItem,
  Alert,
} from '@mui/material'
import {
  CheckCircle as CheckIcon,
  Error as ErrorIcon,
  CloudDownload as DownloadIcon,
  PlaylistPlay as PlaylistIcon,
  Home as HomeIcon,
} from '@mui/icons-material'
import { useTVNavigation } from '../hooks/useTVNavigation'

// TV-friendly button component
const TVButton = ({ children, onClick, focused, buttonRef, variant = 'contained', icon: Icon, disabled = false }) => (
  <Box
    ref={buttonRef}
    onClick={disabled ? undefined : onClick}
    tabIndex={0}
    sx={{
      px: 4,
      py: 2.5,
      cursor: disabled ? 'not-allowed' : 'pointer',
      backgroundColor: disabled
        ? 'rgba(255,255,255,0.1)'
        : variant === 'contained'
          ? (focused ? '#d32f2f' : '#E53935')
          : 'rgba(255,255,255,0.08)',
      borderRadius: '12px',
      transition: 'all 0.2s ease',
      outline: focused ? '4px solid #fff' : 'none',
      outlineOffset: '4px',
      transform: focused ? 'scale(1.05)' : 'scale(1)',
      boxShadow: focused ? '0 8px 32px rgba(229,57,53,0.6)' : '0 2px 8px rgba(0,0,0,0.3)',
      opacity: disabled ? 0.5 : 1,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 1.5,
      '&:hover': {
        backgroundColor: disabled
          ? 'rgba(255,255,255,0.1)'
          : variant === 'contained'
            ? (focused ? '#d32f2f' : '#c62828')
            : 'rgba(255,255,255,0.12)',
        transform: disabled ? 'scale(1)' : (focused ? 'scale(1.05)' : 'scale(1.02)'),
      },
    }}
  >
    {Icon && <Icon sx={{ fontSize: 28, color: '#fff' }} />}
    <Typography
      sx={{
        color: '#fff',
        fontWeight: 700,
        fontSize: '1.3rem',
        letterSpacing: '-0.01em',
        whiteSpace: 'nowrap',
      }}
    >
      {children}
    </Typography>
  </Box>
)

const ImportProgress = () => {
  const { jobId } = useParams()
  const navigate = useNavigate()
  const [status, setStatus] = useState('starting')
  const [progress, setProgress] = useState(0)
  const [message, setMessage] = useState('Iniciando...')
  const [totalTracks, setTotalTracks] = useState(0)
  const [current, setCurrent] = useState(0)
  const [tracks, setTracks] = useState([])
  const [playlistId, setPlaylistId] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    const backendUrl = window.location.origin.replace(':8548', ':8547')
    const token = localStorage.getItem('token')
    const eventSource = new EventSource(
      `${backendUrl}/youtube/jobs/${jobId}/stream?token=${token}`
    )

    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data)
        
        if (data.keepalive) return
        
        if (data.error) {
          setError(data.error)
          setStatus('failed')
          eventSource.close()
          return
        }

        setStatus(data.status)
        setMessage(data.message || '')
        
        if (data.progress !== undefined) {
          setProgress(data.progress)
        }
        
        if (data.total_tracks) {
          setTotalTracks(data.total_tracks)
        }
        
        if (data.current) {
          setCurrent(data.current)
        }
        
        if (data.track_name) {
          setTracks(prev => {
            const newTrack = {
              name: data.track_name,
              status: data.downloaded ? 'success' : data.error ? 'error' : 'downloading',
              error: data.error
            }
            
            // Check if track already exists in list
            const existingIndex = prev.findIndex(t => t.name === data.track_name)
            
            if (existingIndex !== -1) {
              // Update existing track
              const updated = [...prev]
              updated[existingIndex] = newTrack
              return updated
            } else {
              // Add new track
              return [newTrack, ...prev].slice(0, 20)
            }
          })
        }
        
        if (data.playlist_id) {
          setPlaylistId(data.playlist_id)
        }
        
        if (data.status === 'completed' || data.status === 'failed') {
          eventSource.close()
        }
      } catch (err) {
        console.error('Error parsing SSE data:', err)
      }
    }

    eventSource.onerror = (err) => {
      console.error('EventSource error:', err)
      eventSource.close()
      setError('Conexão perdida com o servidor')
      setStatus('failed')
    }

    return () => {
      eventSource.close()
    }
  }, [jobId])

  const getStatusColor = () => {
    switch (status) {
      case 'completed':
        return 'success'
      case 'failed':
        return 'error'
      case 'downloading':
        return 'primary'
      default:
        return 'info'
    }
  }

  const handleViewPlaylist = () => {
    if (playlistId) {
      navigate(`/playlist/${playlistId}`)
    }
  }

  // Available buttons based on status
  const availableButtons = []
  if (status === 'completed' && playlistId) {
    availableButtons.push({ id: 'view', label: 'View Playlist', action: handleViewPlaylist, icon: PlaylistIcon })
  }
  if (status === 'failed') {
    availableButtons.push({ id: 'home', label: 'Back to Home', action: () => navigate('/'), icon: HomeIcon })
  }

  // TV Navigation for buttons
  const buttonNav = useTVNavigation({
    totalItems: availableButtons.length,
    onSelect: (index) => availableButtons[index]?.action(),
    enabled: availableButtons.length > 0,
    categoryMode: true,
  })

  return (
    <Box
      sx={{
        minHeight: '100vh',
        backgroundColor: '#0f0f0f',
        pb: 6,
      }}
    >
      {/* TV Header */}
      <Box
        sx={{
          px: 5,
          py: 4,
          display: 'flex',
          alignItems: 'center',
          gap: 3,
          borderBottom: '1px solid rgba(255,255,255,0.1)',
          mb: 4,
        }}
      >
        <DownloadIcon sx={{ fontSize: 56, color: '#E53935' }} />
        <Box sx={{ flex: 1 }}>
          <Typography
            variant="h3"
            sx={{
              fontWeight: 800,
              color: '#fff',
              letterSpacing: '-0.03em',
              mb: 1,
            }}
          >
            Importing Playlist
          </Typography>
          <Typography
            variant="body1"
            sx={{
              color: 'rgba(255,255,255,0.6)',
              fontSize: '1.2rem',
            }}
          >
            Job ID: {jobId}
          </Typography>
        </Box>
        {/* Status Badge */}
        <Box
          sx={{
            px: 3,
            py: 1.5,
            backgroundColor:
              status === 'completed'
                ? 'rgba(76,175,80,0.2)'
                : status === 'failed'
                  ? 'rgba(229,57,53,0.2)'
                  : 'rgba(33,150,243,0.2)',
            borderRadius: '8px',
            border: `2px solid ${
              status === 'completed'
                ? '#4CAF50'
                : status === 'failed'
                  ? '#E53935'
                  : '#2196F3'
            }`,
          }}
        >
          <Typography
            sx={{
              color: '#fff',
              fontWeight: 700,
              fontSize: '1.3rem',
              textTransform: 'capitalize',
            }}
          >
            {status}
          </Typography>
        </Box>
      </Box>

      {/* Main Content */}
      <Box sx={{ px: 5, maxWidth: 1400, mx: 'auto' }}>
        {/* Error Alert */}
        {error && (
          <Alert
            severity="error"
            sx={{
              mb: 4,
              fontSize: '1.2rem',
              py: 2,
              backgroundColor: 'rgba(229,57,53,0.15)',
              border: '2px solid #E53935',
              '& .MuiAlert-icon': {
                fontSize: 32,
              },
            }}
          >
            {error}
          </Alert>
        )}

        {/* Progress Section */}
        <Box
          sx={{
            backgroundColor: '#1a1a1a',
            borderRadius: '16px',
            p: 5,
            mb: 4,
            border: '1px solid rgba(255,255,255,0.1)',
          }}
        >
          {/* Progress Message and Count */}
          <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 3, alignItems: 'center' }}>
            <Typography
              sx={{
                color: '#fff',
                fontSize: '1.5rem',
                fontWeight: 600,
              }}
            >
              {message}
            </Typography>
            <Typography
              sx={{
                color: 'rgba(255,255,255,0.7)',
                fontSize: '1.8rem',
                fontWeight: 700,
                fontFamily: 'monospace',
              }}
            >
              {current}/{totalTracks}
            </Typography>
          </Box>

          {/* Progress Bar */}
          <Box sx={{ mb: 2 }}>
            <LinearProgress
              variant="determinate"
              value={progress}
              sx={{
                height: 20,
                borderRadius: 10,
                backgroundColor: '#282828',
                '& .MuiLinearProgress-bar': {
                  backgroundColor: '#E53935',
                  borderRadius: 10,
                },
              }}
            />
          </Box>

          {/* Progress Percentage */}
          <Typography
            sx={{
              color: '#E53935',
              fontSize: '2rem',
              fontWeight: 800,
              textAlign: 'center',
              fontFamily: 'monospace',
            }}
          >
            {progress}%
          </Typography>
        </Box>

        {/* Action Buttons */}
        {availableButtons.length > 0 && (
          <Box
            sx={{
              display: 'flex',
              gap: 3,
              justifyContent: 'center',
              mb: 4,
            }}
          >
            {availableButtons.map((button, index) => (
              <TVButton
                key={button.id}
                onClick={button.action}
                focused={buttonNav.focusedIndex === index}
                buttonRef={(el) => buttonNav.registerItem(index, el)}
                icon={button.icon}
              >
                {button.label}
              </TVButton>
            ))}
          </Box>
        )}

        {/* Track List */}
        {tracks.length > 0 && (
          <Box
            sx={{
              backgroundColor: '#1a1a1a',
              borderRadius: '16px',
              p: 4,
              border: '1px solid rgba(255,255,255,0.1)',
            }}
          >
            <Typography
              variant="h4"
              sx={{
                mb: 3,
                fontWeight: 700,
                color: '#fff',
                letterSpacing: '-0.02em',
              }}
            >
              Imported Tracks
            </Typography>
            <List sx={{ p: 0 }}>
              {tracks.map((track, index) => (
                <ListItem
                  key={index}
                  sx={{
                    px: 3,
                    py: 2.5,
                    mb: 1.5,
                    backgroundColor: 'rgba(255,255,255,0.03)',
                    borderRadius: '12px',
                    border: '1px solid rgba(255,255,255,0.05)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 2,
                    transition: 'all 0.2s ease',
                    '&:hover': {
                      backgroundColor: 'rgba(255,255,255,0.05)',
                    },
                  }}
                >
                  {/* Track Number */}
                  <Typography
                    sx={{
                      color: 'rgba(255,255,255,0.4)',
                      fontSize: '1.2rem',
                      fontWeight: 700,
                      minWidth: 40,
                      fontFamily: 'monospace',
                    }}
                  >
                    {index + 1}
                  </Typography>

                  {/* Track Name */}
                  <Box sx={{ flex: 1 }}>
                    <Typography
                      sx={{
                        color: track.status === 'error' ? '#E53935' : '#f0f0f0',
                        fontSize: '1.3rem',
                        fontWeight: 600,
                        letterSpacing: '-0.01em',
                        mb: track.error ? 0.5 : 0,
                      }}
                    >
                      {track.name}
                    </Typography>
                    {track.error && (
                      <Typography
                        sx={{
                          color: 'rgba(229,57,53,0.8)',
                          fontSize: '1.1rem',
                          fontWeight: 500,
                        }}
                      >
                        {track.error}
                      </Typography>
                    )}
                  </Box>

                  {/* Status Icon */}
                  {track.status === 'success' ? (
                    <CheckIcon
                      sx={{
                        color: '#4CAF50',
                        fontSize: 36,
                      }}
                    />
                  ) : track.status === 'error' ? (
                    <ErrorIcon
                      sx={{
                        color: '#E53935',
                        fontSize: 36,
                      }}
                    />
                  ) : (
                    <Box
                      sx={{
                        width: 36,
                        height: 36,
                        borderRadius: '50%',
                        border: '3px solid rgba(255,255,255,0.3)',
                        borderTopColor: '#E53935',
                        animation: 'spin 1s linear infinite',
                        '@keyframes spin': {
                          '0%': { transform: 'rotate(0deg)' },
                          '100%': { transform: 'rotate(360deg)' },
                        },
                      }}
                    />
                  )}
                </ListItem>
              ))}
            </List>
          </Box>
        )}

        {/* Navigation Hint */}
        {availableButtons.length > 0 && (
          <Box
            sx={{
              position: 'fixed',
              bottom: 30,
              right: 30,
              backgroundColor: 'rgba(0,0,0,0.85)',
              backdropFilter: 'blur(10px)',
              px: 4,
              py: 2.5,
              borderRadius: '12px',
              border: '1px solid rgba(255,255,255,0.15)',
            }}
          >
            <Typography
              variant="caption"
              sx={{
                color: '#909090',
                display: 'block',
                mb: 0.5,
                fontSize: '1rem',
              }}
            >
              Use arrow keys to navigate
            </Typography>
            <Typography
              variant="caption"
              sx={{
                color: '#fff',
                fontWeight: 600,
                fontSize: '1.1rem',
              }}
            >
              Press Enter to select
            </Typography>
          </Box>
        )}
      </Box>
    </Box>
  )
}

export default ImportProgress
