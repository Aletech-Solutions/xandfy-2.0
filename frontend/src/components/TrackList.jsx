import { useState } from 'react'
import {
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  IconButton,
  Typography,
  Box,
  Card,
  CardContent,
  CardMedia,
  useMediaQuery,
  useTheme,
} from '@mui/material'
import { PlayArrow, Delete as DeleteIcon, MusicNote, VideoLibrary } from '@mui/icons-material'
import { usePlayer } from '../contexts/PlayerContext'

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
  'linear-gradient(135deg, #e0c3fc 0%, #8ec5fc 100%)',
  'linear-gradient(135deg, #f77062 0%, #fe5196 100%)',
  'linear-gradient(135deg, #fccb90 0%, #d57eeb 100%)',
  'linear-gradient(135deg, #e8198b 0%, #c7eafd 100%)',
  'linear-gradient(135deg, #96fbc4 0%, #f9f586 100%)',
]

const getGradientForItem = (id) => gradients[id % gradients.length]

const getThumbnailUrl = (track) => {
  if (!track.thumbnail_path) return null
  const backendUrl = window.location.origin.replace(':8548', ':8547')
  const token = localStorage.getItem('token')
  return `${backendUrl}/tracks/${track.id}/thumbnail?token=${token}`
}

const TrackList = ({ tracks, onDelete, showDelete = false }) => {
  const { playTrack } = usePlayer()
  const theme = useTheme()
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'))
  const [hoveredRow, setHoveredRow] = useState(null)

  const formatDuration = (seconds) => {
    if (!seconds) return '--:--'
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${mins}:${secs.toString().padStart(2, '0')}`
  }

  const handlePlay = (track, index) => {
    playTrack(track, tracks, index)
  }

  if (!tracks || tracks.length === 0) {
    return (
      <Typography variant="body1" color="text.secondary" sx={{ textAlign: 'center', py: 4 }}>
        No tracks found
      </Typography>
    )
  }

  // Mobile card view
  if (isMobile) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
        {tracks.map((track, index) => (
          <Card
            key={track.id}
            sx={{
              border: '1px solid rgba(255,255,255,0.05)',
              '&:hover': { border: '1px solid rgba(255,255,255,0.1)' },
            }}
          >
            <CardContent sx={{ p: '12px !important' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                {/* Thumbnail */}
                <Box
                  onClick={() => handlePlay(track, index)}
                  sx={{
                    position: 'relative',
                    width: 52,
                    height: 52,
                    flexShrink: 0,
                    borderRadius: '8px',
                    overflow: 'hidden',
                    cursor: 'pointer',
                    '&:hover .play-overlay': { opacity: 1 },
                  }}
                >
                  {track.thumbnail_path ? (
                    <>
                      <CardMedia
                        component="img"
                        image={getThumbnailUrl(track)}
                        alt={track.title}
                        sx={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      />
                      <Box
                        className="play-overlay"
                        sx={{
                          position: 'absolute',
                          inset: 0,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          backgroundColor: 'rgba(0,0,0,0.6)',
                          opacity: 0,
                          transition: 'opacity 0.15s ease',
                        }}
                      >
                        <PlayArrow sx={{ color: '#fff', fontSize: 26 }} />
                      </Box>
                    </>
                  ) : (
                    <Box
                      sx={{
                        width: '100%',
                        height: '100%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        background: getGradientForItem(track.id),
                      }}
                    >
                      {track.media_type === 'video' ? (
                        <VideoLibrary sx={{ color: 'rgba(255,255,255,0.9)', fontSize: 24 }} />
                      ) : (
                        <MusicNote sx={{ color: 'rgba(255,255,255,0.9)', fontSize: 24 }} />
                      )}
                    </Box>
                  )}
                </Box>

                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography
                    variant="body2"
                    noWrap
                    sx={{ fontWeight: 500, letterSpacing: '-0.01em', color: '#f0f0f0' }}
                  >
                    {track.title}
                  </Typography>
                  <Typography variant="caption" color="text.secondary" noWrap>
                    {track.artist?.name || 'Unknown'}
                    {track.album?.title && ` · ${track.album.title}`}
                  </Typography>
                </Box>

                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                  <Typography variant="caption" color="text.secondary">
                    {formatDuration(track.duration)}
                  </Typography>
                  {showDelete && (
                    <IconButton
                      size="small"
                      onClick={() => onDelete(track.id)}
                      sx={{ color: '#606060', '&:hover': { color: '#E53935' }, minWidth: 36, minHeight: 36 }}
                    >
                      <DeleteIcon sx={{ fontSize: 16 }} />
                    </IconButton>
                  )}
                </Box>
              </Box>
            </CardContent>
          </Card>
        ))}
      </Box>
    )
  }

  // Desktop table view — Spotify style
  return (
    <TableContainer sx={{ '& .MuiTable-root': { borderCollapse: 'separate' } }}>
      <Table>
        <TableHead>
          <TableRow>
            <TableCell width={50} sx={{ pl: 2 }}>#</TableCell>
            <TableCell width={64}></TableCell>
            <TableCell>Title</TableCell>
            <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>Artist</TableCell>
            <TableCell sx={{ display: { xs: 'none', lg: 'table-cell' } }}>Album</TableCell>
            <TableCell width={80} align="right">Time</TableCell>
            {showDelete && <TableCell width={48}></TableCell>}
          </TableRow>
        </TableHead>
        <TableBody>
          {tracks.map((track, index) => {
            const isHovered = hoveredRow === track.id
            return (
              <TableRow
                key={track.id}
                onMouseEnter={() => setHoveredRow(track.id)}
                onMouseLeave={() => setHoveredRow(null)}
                sx={{
                  backgroundColor: isHovered ? 'rgba(255,255,255,0.04)' : 'transparent',
                  cursor: 'pointer',
                  borderRadius: 1,
                  transition: 'background-color 0.15s ease',
                }}
              >
                {/* Index / Play button */}
                <TableCell sx={{ pl: 2, width: 50 }}>
                  {isHovered ? (
                    <IconButton
                      size="small"
                      onClick={() => handlePlay(track, index)}
                      sx={{
                        color: '#E53935',
                        p: 0.5,
                        '&:hover': { color: '#FF6F60' },
                      }}
                    >
                      <PlayArrow sx={{ fontSize: 20 }} />
                    </IconButton>
                  ) : (
                    <Typography variant="body2" color="text.secondary" sx={{ ml: 0.5 }}>
                      {index + 1}
                    </Typography>
                  )}
                </TableCell>

                {/* Thumbnail */}
                <TableCell sx={{ width: 64 }}>
                  <Box
                    onClick={() => handlePlay(track, index)}
                    sx={{
                      position: 'relative',
                      width: 44,
                      height: 44,
                      borderRadius: '6px',
                      overflow: 'hidden',
                      cursor: 'pointer',
                      flexShrink: 0,
                      '&:hover .play-overlay': { opacity: 1 },
                    }}
                  >
                    {track.thumbnail_path ? (
                      <>
                        <CardMedia
                          component="img"
                          image={getThumbnailUrl(track)}
                          alt={track.title}
                          sx={{ width: '100%', height: '100%', objectFit: 'cover' }}
                        />
                        <Box
                          className="play-overlay"
                          sx={{
                            position: 'absolute',
                            inset: 0,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            backgroundColor: 'rgba(0,0,0,0.55)',
                            opacity: 0,
                            transition: 'opacity 0.15s ease',
                          }}
                        >
                          <PlayArrow sx={{ color: '#fff', fontSize: 22 }} />
                        </Box>
                      </>
                    ) : (
                      <Box
                        sx={{
                          width: '100%',
                          height: '100%',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          background: getGradientForItem(track.id),
                        }}
                      >
                        {track.media_type === 'video' ? (
                          <VideoLibrary sx={{ color: 'rgba(255,255,255,0.9)', fontSize: 20 }} />
                        ) : (
                          <MusicNote sx={{ color: 'rgba(255,255,255,0.9)', fontSize: 20 }} />
                        )}
                      </Box>
                    )}
                  </Box>
                </TableCell>

                {/* Title */}
                <TableCell onClick={() => handlePlay(track, index)}>
                  <Typography
                    variant="body2"
                    sx={{ fontWeight: 500, letterSpacing: '-0.01em', color: '#f0f0f0' }}
                  >
                    {track.title}
                  </Typography>
                </TableCell>

                {/* Artist */}
                <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>
                  <Typography variant="body2" color="text.secondary">
                    {track.artist?.name || 'Unknown'}
                  </Typography>
                </TableCell>

                {/* Album */}
                <TableCell sx={{ display: { xs: 'none', lg: 'table-cell' } }}>
                  <Typography variant="body2" color="text.secondary">
                    {track.album?.title || '—'}
                  </Typography>
                </TableCell>

                {/* Duration */}
                <TableCell align="right">
                  <Typography variant="body2" color="text.secondary" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                    {formatDuration(track.duration)}
                  </Typography>
                </TableCell>

                {/* Delete */}
                {showDelete && (
                  <TableCell>
                    {isHovered && (
                      <IconButton
                        size="small"
                        onClick={() => onDelete(track.id)}
                        sx={{ color: '#606060', '&:hover': { color: '#E53935' }, p: 0.5 }}
                      >
                        <DeleteIcon sx={{ fontSize: 16 }} />
                      </IconButton>
                    )}
                  </TableCell>
                )}
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
    </TableContainer>
  )
}

export default TrackList
