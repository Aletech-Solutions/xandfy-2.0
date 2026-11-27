import { useState, useEffect } from 'react'
import { Box, IconButton, Slider, Typography, Paper, Tooltip } from '@mui/material'
import {
  PlayArrow,
  Pause,
  SkipNext,
  SkipPrevious,
  Menu as MenuIcon,
  PlaylistAdd,
  MusicNote,
  ShuffleRounded,
  RepeatRounded,
  RepeatOneRounded,
  QueueMusicRounded,
  VolumeUpRounded,
  VolumeDownRounded,
  VolumeOffRounded,
} from '@mui/icons-material'
import { useNavigate } from 'react-router-dom'
import { usePlayer, thumbUrlFor } from '../contexts/PlayerContext'
import AddToPlaylistDialog from './AddToPlaylistDialog'
import QueuePanel from './QueuePanel'
import { useOffline } from '../contexts/OfflineContext'

const formatTime = (seconds) => {
  if (!seconds || isNaN(seconds) || !isFinite(seconds)) return '0:00'
  const h = Math.floor(seconds / 3600)
  const mins = Math.floor((seconds % 3600) / 60)
  const secs = Math.floor(seconds % 60)
  return h > 0
    ? `${h}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
    : `${mins}:${secs.toString().padStart(2, '0')}`
}

const dim = '#a1a1aa'
const on = '#ef4444'

export const ToggleBtn = ({ title, active, onClick, children, size }) => (
  <Tooltip title={title} disableInteractive>
    <IconButton
      onClick={onClick}
      size={size}
      aria-pressed={!!active}
      aria-label={title}
      sx={{
        color: active ? on : dim,
        position: 'relative',
        '&:hover': { color: active ? '#f87171' : '#f4f4f5' },
        // Small dot under an active toggle, like most music apps
        '&::after': active
          ? { content: '""', position: 'absolute', bottom: 2, width: 4, height: 4, borderRadius: '50%', backgroundColor: on }
          : {},
      }}
    >
      {children}
    </IconButton>
  </Tooltip>
)

const Player = ({ onMenuClick, isMobile }) => {
  const offline = useOffline()
  const navigate = useNavigate()
  const [localThumb, setLocalThumb] = useState(null)
  const {
    currentTrack,
    isPlaying,
    duration,
    currentTime,
    togglePlayPause,
    playNext,
    playPrevious,
    seek,
    volume,
    setVolume,
    muted,
    toggleMute,
    shuffle,
    toggleShuffle,
    repeat,
    cycleRepeat,
    queueOpen,
    setQueueOpen,
    queue,
    currentIndex,
  } = usePlayer()

  useEffect(() => {
    let alive = true
    setLocalThumb(null)
    if (currentTrack && offline.downloads[currentTrack.id])
      offline.thumbUrl(currentTrack.id).then((u) => alive && setLocalThumb(u))
    return () => {
      alive = false
    }
  }, [currentTrack?.id, offline.downloads])

  const [addToPlaylistOpen, setAddToPlaylistOpen] = useState(false)
  // While dragging the progress bar, show the drag position and seek once on release
  const [scrub, setScrub] = useState(null)

  if (!currentTrack || currentTrack.media_type === 'video') {
    return <QueuePanel />
  }

  const thumbnailUrl = (!offline.online && localThumb) || thumbUrlFor(currentTrack, 160)
  const shownTime = scrub ?? currentTime
  const upNext = queue.length - currentIndex - 1
  const goArtist = () => currentTrack.artist?.id && navigate(`/artist/${currentTrack.artist.id}`)
  const VolIcon = muted || volume === 0 ? VolumeOffRounded : volume < 0.5 ? VolumeDownRounded : VolumeUpRounded
  const RepeatIcon = repeat === 'one' ? RepeatOneRounded : RepeatRounded
  const repeatTitle = repeat === 'off' ? 'Repeat: off' : repeat === 'all' ? 'Repeat: all' : 'Repeat: this song'

  const art = (size, r) => (
    <Box
      onClick={() => setQueueOpen(true)}
      sx={{
        width: size,
        height: size,
        borderRadius: r,
        overflow: 'hidden',
        flexShrink: 0,
        backgroundColor: '#1c1c21',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        border: '1px solid rgba(255,255,255,0.08)',
        cursor: 'pointer',
      }}
    >
      {thumbnailUrl ? (
        <img decoding="async" src={thumbnailUrl} alt={currentTrack.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
      ) : (
        <MusicNote sx={{ fontSize: size / 2.2, color: on }} />
      )}
    </Box>
  )

  const progress = (
    <Box sx={{ display: 'flex', alignItems: 'center', width: '100%', flex: { xs: 1, md: 'initial' }, gap: 1 }}>
      <Typography variant="caption" sx={{ minWidth: { xs: 32, sm: 38 }, fontSize: '0.7rem', color: dim, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
        {formatTime(shownTime)}
      </Typography>
      <Slider
        size="small"
        value={Math.min(shownTime, duration || 0)}
        max={duration || 0}
        step={0.5}
        onChange={(_, v) => setScrub(v)}
        onChangeCommitted={(_, v) => {
          seek(v)
          setScrub(null)
        }}
        valueLabelDisplay="auto"
        valueLabelFormat={formatTime}
        aria-label="Seek"
        sx={{ mx: { xs: 0.5, sm: 1 } }}
      />
      <Typography variant="caption" sx={{ minWidth: { xs: 32, sm: 38 }, fontSize: '0.7rem', color: dim, fontVariantNumeric: 'tabular-nums' }}>
        {formatTime(duration)}
      </Typography>
    </Box>
  )

  return (
    <>
      <Paper
        elevation={0}
        sx={{
          position: 'fixed',
          bottom: { xs: 'calc(8px + env(safe-area-inset-bottom))', md: 'calc(12px + env(safe-area-inset-bottom))' },
          left: { xs: 8, md: 240 + 12 },
          right: { xs: 8, md: 12 },
          height: { xs: 96, sm: 80 },
          borderRadius: '18px',
          backgroundColor: 'rgba(28, 28, 33, 0.82)',
          backdropFilter: 'blur(24px) saturate(1.4)',
          WebkitBackdropFilter: 'blur(24px) saturate(1.4)',
          border: '1px solid rgba(255,255,255,0.08)',
          boxShadow: '0 18px 50px rgba(0,0,0,0.55)',
          display: 'flex',
          flexDirection: { xs: 'column', md: 'row' },
          alignItems: 'center',
          px: { xs: 1.5, sm: 2, md: 3 },
          py: { xs: 1, sm: 0 },
          zIndex: 1200,
        }}
      >
        {/* Mobile: menu, track info (tap = queue), queue + playlist */}
        {isMobile && (
          <Box sx={{ display: 'flex', alignItems: 'center', width: '100%', justifyContent: 'space-between', mb: 0.5 }}>
            <IconButton onClick={onMenuClick} sx={{ color: dim }} size="small" aria-label="Menu">
              <MenuIcon fontSize="small" />
            </IconButton>

            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flex: 1, mx: 1, minWidth: 0 }}>
              {art(36, '6px')}
              <Box sx={{ minWidth: 0 }} onClick={() => setQueueOpen(true)}>
                <Typography variant="body2" noWrap sx={{ fontWeight: 600, letterSpacing: '-0.01em', fontSize: '0.82rem' }}>
                  {currentTrack.title}
                </Typography>
                <Typography variant="caption" color="text.secondary" noWrap sx={{ fontSize: '0.72rem', display: 'block' }}>
                  {currentTrack.artist?.name || 'Unknown Artist'}
                </Typography>
              </Box>
            </Box>

            <IconButton onClick={() => setQueueOpen(true)} size="small" aria-label="Queue" sx={{ color: queueOpen ? on : dim }}>
              <QueueMusicRounded fontSize="small" />
            </IconButton>
            <IconButton onClick={() => setAddToPlaylistOpen(true)} size="small" aria-label="Add to playlist" sx={{ color: dim, '&:hover': { color: on } }}>
              <PlaylistAdd fontSize="small" />
            </IconButton>
          </Box>
        )}

        {/* Desktop: artwork + title; title/artist go to the artist page */}
        {!isMobile && (
          <Box sx={{ display: 'flex', alignItems: 'center', width: '30%', gap: 2, minWidth: 0 }}>
            {art(48, '8px')}
            <Box sx={{ minWidth: 0 }}>
              <Typography
                variant="body2"
                noWrap
                title={currentTrack.title}
                onClick={goArtist}
                sx={{ fontWeight: 600, letterSpacing: '-0.01em', color: '#f4f4f5', fontSize: '0.88rem', cursor: currentTrack.artist?.id ? 'pointer' : 'default' }}
              >
                {currentTrack.title}
              </Typography>
              <Typography
                variant="caption"
                color="text.secondary"
                noWrap
                onClick={goArtist}
                sx={{
                  fontSize: '0.75rem',
                  display: 'block',
                  cursor: currentTrack.artist?.id ? 'pointer' : 'default',
                  '&:hover': currentTrack.artist?.id ? { textDecoration: 'underline', color: '#f4f4f5' } : {},
                }}
              >
                {currentTrack.artist?.name || 'Unknown Artist'}
              </Typography>
            </Box>
          </Box>
        )}

        {/* Transport + progress */}
        <Box
          sx={{
            display: 'flex',
            flexDirection: { xs: 'row', md: 'column' },
            alignItems: 'center',
            width: { xs: '100%', md: '40%' },
            gap: { xs: 0.5, md: 0 },
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', mb: { xs: 0, md: 0.25 } }}>
            {!isMobile && (
              <ToggleBtn title={shuffle ? 'Shuffle: on (s)' : 'Shuffle: off (s)'} active={shuffle} onClick={toggleShuffle} size="small">
                <ShuffleRounded fontSize="small" />
              </ToggleBtn>
            )}
            <Tooltip title="Previous (p)" disableInteractive>
              <IconButton onClick={playPrevious} aria-label="Previous" sx={{ color: dim, '&:hover': { color: '#f4f4f5' } }} size={isMobile ? 'small' : 'medium'}>
                <SkipPrevious fontSize={isMobile ? 'small' : 'medium'} />
              </IconButton>
            </Tooltip>

            <IconButton
              onClick={togglePlayPause}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              sx={{
                backgroundColor: '#f4f4f5',
                color: '#0f0f0f',
                mx: 1,
                width: { xs: 34, sm: 38 },
                height: { xs: 34, sm: 38 },
                transition: 'all 0.15s ease',
                '&:hover': { backgroundColor: '#ffffff', transform: 'scale(1.05)' },
                '&:active': { transform: 'scale(0.97)' },
              }}
              size="medium"
            >
              {isPlaying ? <Pause sx={{ fontSize: { xs: 18, sm: 20 } }} /> : <PlayArrow sx={{ fontSize: { xs: 18, sm: 20 } }} />}
            </IconButton>

            <Tooltip title={upNext > 0 ? `Next (n) · ${upNext} up next` : repeat === 'all' ? 'Next (n) · back to start' : 'Next (n)'} disableInteractive>
              <IconButton onClick={playNext} aria-label="Next" sx={{ color: dim, '&:hover': { color: '#f4f4f5' } }} size={isMobile ? 'small' : 'medium'}>
                <SkipNext fontSize={isMobile ? 'small' : 'medium'} />
              </IconButton>
            </Tooltip>
            {!isMobile && (
              <ToggleBtn title={`${repeatTitle} (r)`} active={repeat !== 'off'} onClick={cycleRepeat} size="small">
                <RepeatIcon fontSize="small" />
              </ToggleBtn>
            )}
          </Box>

          {progress}

        </Box>

        {/* Desktop right: volume, queue, playlist */}
        {!isMobile && (
          <Box sx={{ width: '30%', display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 0.5, pr: 1 }}>
            <Tooltip title={upNext > 0 ? `Queue (q) · ${upNext} up next` : 'Queue (q)'} disableInteractive>
              <IconButton onClick={() => setQueueOpen(!queueOpen)} aria-label="Queue" sx={{ color: queueOpen ? on : dim, '&:hover': { color: '#f4f4f5' } }}>
                <QueueMusicRounded />
              </IconButton>
            </Tooltip>
            <Tooltip title={muted ? 'Unmute (m)' : 'Mute (m)'} disableInteractive>
              <IconButton onClick={toggleMute} aria-label="Mute" sx={{ color: dim, '&:hover': { color: '#f4f4f5' } }}>
                <VolIcon />
              </IconButton>
            </Tooltip>
            <Slider
              size="small"
              value={muted ? 0 : Math.round(volume * 100)}
              onChange={(_, v) => setVolume(v / 100)}
              aria-label="Volume"
              sx={{ width: { md: 80, lg: 110 }, mr: 1, color: '#f4f4f5', '& .MuiSlider-thumb': { width: 10, height: 10 } }}
            />
            <Tooltip title="Add to playlist" disableInteractive>
              <IconButton
                onClick={() => setAddToPlaylistOpen(true)}
                aria-label="Add to playlist"
                sx={{ color: dim, transition: 'all 0.15s ease', '&:hover': { color: on, backgroundColor: 'rgba(239,68,68,0.1)' } }}
              >
                <PlaylistAdd />
              </IconButton>
            </Tooltip>
          </Box>
        )}

        {currentTrack && (
          <AddToPlaylistDialog
            open={addToPlaylistOpen}
            onClose={() => setAddToPlaylistOpen(false)}
            trackId={currentTrack.id}
            trackTitle={currentTrack.title}
          />
        )}
      </Paper>
      <QueuePanel />
    </>
  )
}

export default Player
