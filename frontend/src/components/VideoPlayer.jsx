import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { Box, IconButton, Typography } from '@mui/material'
import { Close as CloseIcon } from '@mui/icons-material'
import { usePlayer } from '../contexts/PlayerContext'
import { API_BASE } from '../api/base'
import { useOffline } from '../contexts/OfflineContext'

const VideoPlayer = () => {
  const { currentTrack, isPlaying, setIsPlaying } = usePlayer()
  const location = useLocation()
  const videoRef = useRef(null)
  const offline = useOffline()

  const isVideoPage = location.pathname.startsWith('/video/')

  // Hooks must always be called unconditionally (Rules of Hooks).
  // The guard inside the effect prevents it from running on the dedicated video page.
  useEffect(() => {
    if (isVideoPage) return
    if (currentTrack && currentTrack.media_type === 'video' && videoRef.current) {
      const backendUrl = API_BASE
      const token = localStorage.getItem('token')
      const streamUrl = `${backendUrl}/tracks/${currentTrack.id}/stream?token=${token}`
      const el = videoRef.current
      const start = (url) => {
        el.src = url
        if (isPlaying) {
          el.play().catch(err => {
            console.error('Error playing video:', err)
            setIsPlaying(false)
          })
        }
      }
      if (offline?.downloads[currentTrack.id]) offline.mediaUrl(currentTrack.id).then((u) => start(u || streamUrl))
      else start(streamUrl)
    }
  }, [currentTrack, isPlaying, isVideoPage])

  const handleClose = () => {
    if (videoRef.current) {
      videoRef.current.pause()
    }
    setIsPlaying(false)
  }

  if (isVideoPage) return null
  if (!currentTrack || currentTrack.media_type !== 'video' || !isPlaying) return null

  return (
    <Box
      sx={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.95)',
        zIndex: 9999,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 2,
      }}
    >
      {/* Close Button */}
      <Box
        sx={{
          position: 'absolute',
          top: 'calc(16px + var(--safe-top))',
          right: 16,
        }}
      >
        <IconButton onClick={handleClose} sx={{ color: 'white' }}>
          <CloseIcon />
        </IconButton>
      </Box>

      {/* Video Title */}
      <Box
        sx={{
          position: 'absolute',
          top: 'calc(16px + var(--safe-top))',
          left: 16,
          maxWidth: 'calc(100% - 100px)',
        }}
      >
        <Typography variant="h6" sx={{ color: 'white', fontWeight: 500 }}>
          {currentTrack.title}
        </Typography>
        <Typography variant="body2" sx={{ color: '#aaa' }}>
          {currentTrack.artist?.name}
        </Typography>
      </Box>

      {/* Video Player */}
      <video
        ref={videoRef}
        controls
        autoPlay
        style={{
          maxWidth: '100%',
          maxHeight: '100%',
          width: 'auto',
          height: 'auto',
        }}
      />
    </Box>
  )
}

export default VideoPlayer
