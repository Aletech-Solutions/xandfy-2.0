import { useEffect, useRef } from 'react'
import { Box, Drawer, IconButton, Typography, Tooltip, Button, useMediaQuery } from '@mui/material'
import {
  CloseRounded,
  KeyboardArrowUpRounded,
  KeyboardArrowDownRounded,
  RemoveCircleOutlineRounded,
  MusicNoteRounded,
  EqualizerRounded,
} from '@mui/icons-material'
import { usePlayer, thumbUrlFor } from '../contexts/PlayerContext'
import { ShuffleRounded, RepeatRounded, RepeatOneRounded } from '@mui/icons-material'

const MAX_SHOWN = 200

const Row = ({ track, active, onPlay, onUp, onDown, onRemove, isPlaying }) => {
  const art = thumbUrlFor(track, 160)
  return (
    <Box
      onClick={onPlay}
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: 1.25,
        px: 1,
        py: 0.75,
        borderRadius: '10px',
        cursor: 'pointer',
        backgroundColor: active ? 'rgba(239,68,68,0.12)' : 'transparent',
        '&:hover': { backgroundColor: active ? 'rgba(239,68,68,0.16)' : 'rgba(255,255,255,0.05)' },
        '&:hover .q-actions': { opacity: 1 },
      }}
    >
      <Box
        sx={{
          width: 40,
          height: 40,
          borderRadius: '6px',
          overflow: 'hidden',
          flexShrink: 0,
          backgroundColor: '#1c1c21',
          display: 'grid',
          placeItems: 'center',
          position: 'relative',
        }}
      >
        {art ? (
          <img src={art} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        ) : (
          <MusicNoteRounded sx={{ fontSize: 18, color: '#71717a' }} />
        )}
        {active && (
          <Box sx={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', backgroundColor: 'rgba(0,0,0,0.55)' }}>
            <EqualizerRounded sx={{ fontSize: 20, color: '#ef4444', opacity: isPlaying ? 1 : 0.6 }} />
          </Box>
        )}
      </Box>
      <Box sx={{ minWidth: 0, flex: 1 }}>
        <Typography noWrap sx={{ fontSize: 13.5, fontWeight: 600, color: active ? '#ef4444' : '#f4f4f5' }}>
          {track.title}
        </Typography>
        <Typography noWrap sx={{ fontSize: 12, color: '#a1a1aa' }}>
          {track.artist?.name || 'Unknown artist'}
        </Typography>
      </Box>
      {!active && (
        <Box
          className="q-actions"
          onClick={(e) => e.stopPropagation()}
          sx={{ display: 'flex', opacity: { xs: 1, md: 0 }, transition: 'opacity .15s' }}
        >
          <IconButton size="small" onClick={onUp} disabled={!onUp} aria-label="Move up" sx={{ color: '#a1a1aa' }}>
            <KeyboardArrowUpRounded fontSize="small" />
          </IconButton>
          <IconButton size="small" onClick={onDown} disabled={!onDown} aria-label="Move down" sx={{ color: '#a1a1aa' }}>
            <KeyboardArrowDownRounded fontSize="small" />
          </IconButton>
          <IconButton size="small" onClick={onRemove} aria-label="Remove from queue" sx={{ color: '#a1a1aa', '&:hover': { color: '#ef4444' } }}>
            <RemoveCircleOutlineRounded fontSize="small" />
          </IconButton>
        </Box>
      )}
    </Box>
  )
}

const QueuePanel = () => {
  const { queue, currentIndex, queueOpen, setQueueOpen, playAt, moveInQueue, removeFromQueue, clearUpcoming, isPlaying, shuffle, repeat, toggleShuffle, cycleRepeat } =
    usePlayer()
  const isMobile = useMediaQuery('(max-width:899px)')
  const currentRef = useRef(null)

  useEffect(() => {
    if (queueOpen) setTimeout(() => currentRef.current?.scrollIntoView({ block: 'center' }), 50)
  }, [queueOpen])

  const current = queue[currentIndex]
  const upcoming = queue.slice(currentIndex + 1, currentIndex + 1 + MAX_SHOWN)
  const hidden = Math.max(0, queue.length - currentIndex - 1 - MAX_SHOWN)
  const history = queue.slice(Math.max(0, currentIndex - 20), Math.max(0, currentIndex))
  const historyStart = Math.max(0, currentIndex - 20)

  return (
    <Drawer
      anchor={isMobile ? 'bottom' : 'right'}
      open={queueOpen}
      onClose={() => setQueueOpen(false)}
      PaperProps={{
        sx: {
          width: isMobile ? '100%' : 400,
          height: isMobile ? '80vh' : '100%',
          backgroundColor: '#141417',
          backgroundImage: 'none',
          borderLeft: isMobile ? 'none' : '1px solid rgba(255,255,255,0.08)',
          borderTopLeftRadius: isMobile ? 18 : 0,
          borderTopRightRadius: isMobile ? 18 : 0,
          pb: 'env(safe-area-inset-bottom)',
        },
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', px: 2, pt: 2, pb: 1 }}>
        <Box sx={{ flex: 1 }}>
          <Typography sx={{ fontSize: 18, fontWeight: 700, letterSpacing: '-0.02em' }}>Queue</Typography>
          <Typography sx={{ fontSize: 12, color: '#a1a1aa' }}>
            {queue.length} {queue.length === 1 ? 'song' : 'songs'}
            {shuffle ? ' · shuffle on' : ''}
            {repeat === 'all' ? ' · repeat all' : repeat === 'one' ? ' · repeat one' : ''}
          </Typography>
        </Box>
        <Tooltip title={shuffle ? 'Shuffle: on' : 'Shuffle: off'}>
          <IconButton onClick={toggleShuffle} aria-label="Shuffle" aria-pressed={shuffle} sx={{ color: shuffle ? '#ef4444' : '#a1a1aa' }}>
            <ShuffleRounded />
          </IconButton>
        </Tooltip>
        <Tooltip title={repeat === 'off' ? 'Repeat: off' : repeat === 'all' ? 'Repeat: all' : 'Repeat: this song'}>
          <IconButton onClick={cycleRepeat} aria-label="Repeat" aria-pressed={repeat !== 'off'} sx={{ color: repeat !== 'off' ? '#ef4444' : '#a1a1aa' }}>
            {repeat === 'one' ? <RepeatOneRounded /> : <RepeatRounded />}
          </IconButton>
        </Tooltip>
        <IconButton onClick={() => setQueueOpen(false)} aria-label="Close queue" sx={{ color: '#a1a1aa' }}>
          <CloseRounded />
        </IconButton>
      </Box>

      <Box sx={{ overflowY: 'auto', px: 1, pb: 2, flex: 1, minHeight: 0 }}>
        {!current && (
          <Typography sx={{ color: '#a1a1aa', fontSize: 14, px: 1, py: 4, textAlign: 'center' }}>
            Nothing playing. Play a song, or use ⋮ → Add to queue on any song.
          </Typography>
        )}

        {history.length > 0 && (
          <>
            <Typography sx={{ fontSize: 11.5, fontWeight: 700, color: '#71717a', textTransform: 'uppercase', letterSpacing: '.08em', px: 1, pt: 1, pb: 0.5 }}>
              Played
            </Typography>
            <Box sx={{ opacity: 0.55 }}>
              {history.map((t, k) => (
                <Row key={`h${historyStart + k}-${t.id}`} track={t} onPlay={() => playAt(historyStart + k)} onRemove={() => removeFromQueue(historyStart + k)} />
              ))}
            </Box>
          </>
        )}

        {current && (
          <>
            <Typography sx={{ fontSize: 11.5, fontWeight: 700, color: '#71717a', textTransform: 'uppercase', letterSpacing: '.08em', px: 1, pt: 1.5, pb: 0.5 }}>
              Now playing
            </Typography>
            <Box ref={currentRef}>
              <Row track={current} active isPlaying={isPlaying} onPlay={() => {}} />
            </Box>
          </>
        )}

        {upcoming.length > 0 && (
          <>
            <Box sx={{ display: 'flex', alignItems: 'center', px: 1, pt: 1.5, pb: 0.5 }}>
              <Typography sx={{ flex: 1, fontSize: 11.5, fontWeight: 700, color: '#71717a', textTransform: 'uppercase', letterSpacing: '.08em' }}>
                Up next
              </Typography>
              <Tooltip title="Remove every song after the current one">
                <Button size="small" onClick={clearUpcoming} sx={{ color: '#a1a1aa', fontSize: 12, minWidth: 0, textTransform: 'none' }}>
                  Clear
                </Button>
              </Tooltip>
            </Box>
            {upcoming.map((t, k) => {
              const idx = currentIndex + 1 + k
              return (
                <Row
                  key={`u${idx}-${t.id}`}
                  track={t}
                  onPlay={() => playAt(idx)}
                  onUp={k > 0 ? () => moveInQueue(idx, idx - 1) : undefined}
                  onDown={idx < queue.length - 1 ? () => moveInQueue(idx, idx + 1) : undefined}
                  onRemove={() => removeFromQueue(idx)}
                />
              )
            })}
            {hidden > 0 && (
              <Typography sx={{ color: '#71717a', fontSize: 12, px: 1, pt: 1 }}>…and {hidden} more</Typography>
            )}
          </>
        )}
      </Box>

      {!isMobile && (
        <Typography sx={{ fontSize: 11, color: '#52525b', px: 2, pb: 1.5 }}>
          Keys: space play/pause · n/p next/prev · j/l ±10 s · m mute · s shuffle · r repeat · q queue
        </Typography>
      )}
    </Drawer>
  )
}

export default QueuePanel
