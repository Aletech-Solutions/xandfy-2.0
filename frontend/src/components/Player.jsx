import { useState } from 'react'
import { Box, IconButton, Slider, Typography, Paper } from '@mui/material'
import {
  PlayArrow,
  Pause,
  SkipNext,
  SkipPrevious,
  Menu as MenuIcon,
  PlaylistAdd,
  MusicNote,
} from '@mui/icons-material'
import { usePlayer } from '../contexts/PlayerContext'
import AddToPlaylistDialog from './AddToPlaylistDialog'

const getThumbnailUrl = (track) => {
  if (!track?.thumbnail_path) return null
  const backendUrl = window.location.origin.replace(':8548', ':8547')
  const token = localStorage.getItem('token')
  return `${backendUrl}/tracks/${track.id}/thumbnail?token=${token}&w=160`
}

const Player = ({ onMenuClick, isMobile }) => {
  const {
    currentTrack,
    isPlaying,
    duration,
    currentTime,
    togglePlayPause,
    playNext,
    playPrevious,
    seek,
  } = usePlayer()

  const [addToPlaylistOpen, setAddToPlaylistOpen] = useState(false)

  const formatTime = (seconds) => {
    if (!seconds || isNaN(seconds)) return '0:00'
    const mins = Math.floor(seconds / 60)
    const secs = Math.floor(seconds % 60)
    return `${mins}:${secs.toString().padStart(2, '0')}`
  }

  const handleSliderChange = (event, newValue) => {
    seek(newValue)
  }

  if (!currentTrack || currentTrack.media_type === 'video') {
    return null
  }

  const thumbnailUrl = getThumbnailUrl(currentTrack)

  return (
    <Paper
      elevation={0}
      sx={{
        position: 'fixed',
        bottom: 0,
        left: 0,
        right: 0,
        height: { xs: 100, sm: 88 },
        backgroundColor: 'rgba(12, 12, 12, 0.88)',
        backdropFilter: 'blur(24px)',
        WebkitBackdropFilter: 'blur(24px)',
        borderTop: '1px solid rgba(255,255,255,0.08)',
        display: 'flex',
        flexDirection: { xs: 'column', md: 'row' },
        alignItems: 'center',
        px: { xs: 1.5, sm: 2, md: 3 },
        py: { xs: 1, sm: 0 },
        zIndex: 1200,
      }}
    >
      {/* Mobile: Track info and menu toggle */}
      {isMobile && (
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            width: '100%',
            justifyContent: 'space-between',
            mb: 0.5,
          }}
        >
          <IconButton onClick={onMenuClick} sx={{ color: '#b0b0b0' }} size="small">
            <MenuIcon fontSize="small" />
          </IconButton>

          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flex: 1, mx: 1, minWidth: 0 }}>
            {/* Mobile thumbnail */}
            <Box
              sx={{
                width: 36,
                height: 36,
                borderRadius: '6px',
                overflow: 'hidden',
                flexShrink: 0,
                backgroundColor: '#1e1e1e',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                border: '1px solid rgba(255,255,255,0.08)',
              }}
            >
              {thumbnailUrl ? (
                <img
                  loading="lazy"
                  decoding="async"
                  src={thumbnailUrl}
                  alt={currentTrack.title}
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
              ) : (
                <MusicNote sx={{ fontSize: 18, color: '#E53935' }} />
              )}
            </Box>
            <Box sx={{ minWidth: 0 }}>
              <Typography
                variant="body2"
                noWrap
                sx={{ fontWeight: 600, letterSpacing: '-0.01em', fontSize: '0.82rem' }}
              >
                {currentTrack.title}
              </Typography>
              <Typography variant="caption" color="text.secondary" noWrap sx={{ fontSize: '0.72rem' }}>
                {currentTrack.artist?.name || 'Unknown Artist'}
              </Typography>
            </Box>
          </Box>

          <IconButton
            onClick={() => setAddToPlaylistOpen(true)}
            size="small"
            sx={{ color: '#909090', '&:hover': { color: '#E53935' } }}
          >
            <PlaylistAdd fontSize="small" />
          </IconButton>
        </Box>
      )}

      {/* Desktop: Track info with thumbnail */}
      {!isMobile && (
        <Box sx={{ display: 'flex', alignItems: 'center', width: '30%', gap: 2 }}>
          {/* Thumbnail */}
          <Box
            sx={{
              width: 48,
              height: 48,
              borderRadius: '8px',
              overflow: 'hidden',
              flexShrink: 0,
              backgroundColor: '#1e1e1e',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              border: '1px solid rgba(255,255,255,0.08)',
              boxShadow: '0 2px 8px rgba(0,0,0,0.4)',
            }}
          >
            {thumbnailUrl ? (
              <img
                loading="lazy"
                decoding="async"
                src={thumbnailUrl}
                alt={currentTrack.title}
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            ) : (
              <MusicNote sx={{ fontSize: 22, color: '#E53935' }} />
            )}
          </Box>

          {/* Track info */}
          <Box sx={{ minWidth: 0 }}>
            <Typography
              variant="body2"
              noWrap
              sx={{
                fontWeight: 600,
                letterSpacing: '-0.01em',
                color: '#f0f0f0',
                fontSize: '0.88rem',
              }}
            >
              {currentTrack.title}
            </Typography>
            <Typography
              variant="caption"
              color="text.secondary"
              noWrap
              sx={{ fontSize: '0.75rem' }}
            >
              {currentTrack.artist?.name || 'Unknown Artist'}
            </Typography>
          </Box>
        </Box>
      )}

      {/* Player controls */}
      <Box
        sx={{
          display: 'flex',
          flexDirection: { xs: 'row', md: 'column' },
          alignItems: 'center',
          width: { xs: '100%', md: '40%' },
          gap: { xs: 1, md: 0 },
        }}
      >
        {/* Transport buttons */}
        <Box sx={{ display: 'flex', alignItems: 'center', mb: { xs: 0, md: 0.5 } }}>
          <IconButton
            onClick={playPrevious}
            sx={{ color: '#b0b0b0', '&:hover': { color: '#f0f0f0' } }}
            size={isMobile ? 'small' : 'medium'}
          >
            <SkipPrevious fontSize={isMobile ? 'small' : 'medium'} />
          </IconButton>

          <IconButton
            onClick={togglePlayPause}
            sx={{
              backgroundColor: '#f0f0f0',
              color: '#0f0f0f',
              mx: 1,
              width: { xs: 34, sm: 38 },
              height: { xs: 34, sm: 38 },
              transition: 'all 0.15s ease',
              '&:hover': {
                backgroundColor: '#ffffff',
                transform: 'scale(1.05)',
              },
              '&:active': {
                transform: 'scale(0.97)',
              },
            }}
            size="medium"
          >
            {isPlaying ? (
              <Pause sx={{ fontSize: { xs: 18, sm: 20 } }} />
            ) : (
              <PlayArrow sx={{ fontSize: { xs: 18, sm: 20 } }} />
            )}
          </IconButton>

          <IconButton
            onClick={playNext}
            sx={{ color: '#b0b0b0', '&:hover': { color: '#f0f0f0' } }}
            size={isMobile ? 'small' : 'medium'}
          >
            <SkipNext fontSize={isMobile ? 'small' : 'medium'} />
          </IconButton>
        </Box>

        {/* Progress bar */}
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            width: '100%',
            flex: { xs: 1, md: 'initial' },
            gap: 1,
          }}
        >
          <Typography
            variant="caption"
            sx={{
              minWidth: { xs: 32, sm: 38 },
              fontSize: '0.7rem',
              color: '#909090',
              textAlign: 'right',
            }}
          >
            {formatTime(currentTime)}
          </Typography>

          <Slider
            size="small"
            value={currentTime}
            max={duration}
            onChange={handleSliderChange}
            sx={{ mx: { xs: 0.5, sm: 1 } }}
          />

          <Typography
            variant="caption"
            sx={{ minWidth: { xs: 32, sm: 38 }, fontSize: '0.7rem', color: '#909090' }}
          >
            {formatTime(duration)}
          </Typography>
        </Box>
      </Box>

      {/* Desktop right: Playlist button */}
      {!isMobile && (
        <Box
          sx={{
            width: '30%',
            display: 'flex',
            justifyContent: 'flex-end',
            alignItems: 'center',
            pr: 1,
          }}
        >
          <IconButton
            onClick={() => setAddToPlaylistOpen(true)}
            sx={{
              color: '#909090',
              transition: 'all 0.15s ease',
              '&:hover': {
                color: '#E53935',
                backgroundColor: 'rgba(229,57,53,0.1)',
              },
            }}
            title="Add to playlist"
          >
            <PlaylistAdd />
          </IconButton>
        </Box>
      )}

      {/* Add to Playlist Dialog */}
      {currentTrack && (
        <AddToPlaylistDialog
          open={addToPlaylistOpen}
          onClose={() => setAddToPlaylistOpen(false)}
          trackId={currentTrack.id}
          trackTitle={currentTrack.title}
        />
      )}
    </Paper>
  )
}

export default Player
