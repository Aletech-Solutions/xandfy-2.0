import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Box, Typography, IconButton, LinearProgress, Dialog, DialogTitle, DialogContent, DialogActions, Button } from '@mui/material'
import {
  DownloadDoneRounded,
  DeleteOutlineRounded,
  PlayArrowRounded,
  CloudOffRounded,
  MusicNoteRounded,
  SmartDisplayRounded,
} from '@mui/icons-material'
import { useOffline } from '../contexts/OfflineContext'
import { usePlayer } from '../contexts/PlayerContext'
import { PageHeader, TabPill, Dot, c, formatDuration } from '../components/ui'
import { secureUrl } from '../offline/secure'
import GetAppButtons from '../components/GetAppButtons'

const fmtBytes = (b) => {
  if (!b && b !== 0) return ''
  const u = ['B', 'KB', 'MB', 'GB', 'TB']
  let i = 0
  while (b >= 1024 && i < u.length - 1) {
    b /= 1024
    i++
  }
  return `${b.toFixed(b >= 10 || i === 0 ? 0 : 1)} ${u[i]}`
}

// Artwork stored on the device
const OfflineArt = ({ item, size }) => {
  const { thumbUrl } = useOffline()
  const [url, setUrl] = useState(null)
  useEffect(() => {
    let alive = true
    if (item.thumbnail_path) thumbUrl(item.id).then((u) => alive && setUrl(u))
    return () => {
      alive = false
    }
  }, [item.id])
  const isVideo = item.media_type === 'video'
  return (
    <Box
      sx={{
        width: size,
        aspectRatio: isVideo ? '16 / 9' : '1 / 1',
        borderRadius: '10px',
        overflow: 'hidden',
        flexShrink: 0,
        backgroundColor: c.surface2,
        display: 'grid',
        placeItems: 'center',
      }}
    >
      {url ? (
        <img alt="" src={url} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
      ) : isVideo ? (
        <SmartDisplayRounded sx={{ color: c.text3 }} />
      ) : (
        <MusicNoteRounded sx={{ color: c.text3 }} />
      )}
    </Box>
  )
}

const Downloads = () => {
  const navigate = useNavigate()
  const { downloads, progress, online, storage, remove } = useOffline()
  const { playTrack } = usePlayer()
  const [tab, setTab] = useState('all')
  const [confirm, setConfirm] = useState(null)
  const [swReady, setSwReady] = useState(null)
  useEffect(() => {
    if (!('serviceWorker' in navigator) || !window.isSecureContext) return setSwReady(false)
    navigator.serviceWorker.getRegistration().then((r) => setSwReady(!!(r && r.active)))
  }, [])

  const items = useMemo(
    () =>
      Object.values(downloads)
        .filter((i) => tab === 'all' || (tab === 'video' ? i.media_type === 'video' : i.media_type !== 'video'))
        .sort((a, b) => b.savedAt - a.savedAt),
    [downloads, tab],
  )
  const all = Object.values(downloads)
  const totalSize = all.reduce((a, i) => a + (i.size || 0), 0)
  const audio = items.filter((i) => i.media_type !== 'video')
  const running = Object.entries(progress)

  const play = (item) => {
    if (item.media_type === 'video') navigate(`/video/${item.id}`)
    else playTrack(item, audio, audio.indexOf(item))
  }

  return (
    <Box sx={{ pb: { xs: 15, sm: 14 } }}>
      <PageHeader
        title="Downloads"
        meta={
          <>
            <span>
              {all.length} {all.length === 1 ? 'item' : 'items'} on this device
            </span>
            <Dot />
            <span>{fmtBytes(totalSize)}</span>
            {!online && (
              <>
                <Dot />
                <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, color: '#fbbf24' }}>
                  <CloudOffRounded sx={{ fontSize: 16 }} /> Offline
                </Box>
              </>
            )}
          </>
        }
      />

      <Box
        sx={{
          display: 'inline-flex', alignItems: 'center', gap: 1, mb: 2.5, px: 1.5, py: 0.75, borderRadius: '999px', fontSize: 13,
          backgroundColor: swReady ? 'rgba(16,185,129,0.12)' : 'rgba(251,191,36,0.12)',
          color: swReady ? '#6ee7b7' : '#fde68a',
        }}
      >
        {swReady === null
          ? 'Checking offline mode…'
          : swReady
            ? '✓ Offline mode ready: this app opens without a connection'
            : window.isSecureContext
              ? 'Offline mode is still installing. Reload once while online.'
              : (
                <span>
                  Offline mode needs the secure address:{' '}
                  <a href={secureUrl()} style={{ color: '#fff', fontWeight: 700 }}>open it here</a>
                </span>
              )}
      </Box>

      {!/XandfyApp\//.test(navigator.userAgent) && (
        <Box sx={{ mb: 3, p: 2, maxWidth: 620, borderRadius: '16px', backgroundColor: c.surface, border: `1px solid ${c.border}` }}>
          <Typography sx={{ fontSize: 15, fontWeight: 700, color: c.text, mb: 0.5 }}>Use Xandfy offline on your phone</Typography>
          <Typography sx={{ fontSize: 13.5, color: c.text2, mb: 1.5 }}>
            Easiest: install the Android app. Or install the certificate once, then open the secure address and add it to your home screen.
          </Typography>
          <GetAppButtons />
        </Box>
      )}

      {storage?.quota ? (
        <Box sx={{ maxWidth: 520, mb: 3 }}>
          <LinearProgress
            variant="determinate"
            value={Math.min(100, (storage.usage / storage.quota) * 100)}
            sx={{ height: 6, borderRadius: 3, backgroundColor: c.surface2, '& .MuiLinearProgress-bar': { backgroundColor: c.accent, borderRadius: 3 } }}
          />
          <Typography sx={{ mt: 0.75, fontSize: 12.5, color: c.text3 }}>
            {fmtBytes(storage.usage)} used of {fmtBytes(storage.quota)} available to Xandfy
            {storage.persisted ? ' · kept until you remove it' : ' · the browser may clear this if space runs low'}
          </Typography>
        </Box>
      ) : null}

      <Box sx={{ display: 'flex', gap: 1, mb: 3, flexWrap: 'wrap' }}>
        {[
          ['all', 'All'],
          ['audio', 'Music'],
          ['video', 'Videos'],
        ].map(([k, l]) => (
          <TabPill key={k} label={l} selected={tab === k} onClick={() => setTab(k)} />
        ))}
      </Box>

      {running.length > 0 && (
        <Typography sx={{ mb: 2, fontSize: 13.5, color: c.text2 }}>
          Downloading {running.length} {running.length === 1 ? 'item' : 'items'}…
        </Typography>
      )}

      {items.length === 0 ? (
        <Box sx={{ textAlign: 'center', py: 10, color: c.text2 }}>
          <DownloadDoneRounded sx={{ fontSize: 56, color: c.text3, mb: 1.5 }} />
          <Typography sx={{ fontSize: 18, fontWeight: 700, color: c.text, mb: 0.5 }}>Nothing downloaded yet</Typography>
          <Typography sx={{ fontSize: 14 }}>
            Use the download button on any song or video to keep it on this device and play it without a connection.
          </Typography>
        </Box>
      ) : (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5, maxWidth: 980 }}>
          {items.map((item) => (
            <Box
              key={item.id}
              onClick={() => play(item)}
              tabIndex={0}
              role="button"
              onKeyDown={(e) => e.key === 'Enter' && play(item)}
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: { xs: 1.5, md: 2 },
                p: 1,
                borderRadius: '12px',
                cursor: 'pointer',
                '&:hover, &:focus-visible': { backgroundColor: c.surface, outline: 'none' },
                '&:hover .dl-play': { opacity: 1 },
              }}
            >
              <Box sx={{ position: 'relative' }}>
                <OfflineArt item={item} size={item.media_type === 'video' ? { xs: 112, md: 144 } : { xs: 63, md: 81 }} />
                <Box className="dl-play" sx={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', backgroundColor: 'rgba(0,0,0,0.4)', borderRadius: '10px', opacity: 0, transition: 'opacity .15s' }}>
                  <PlayArrowRounded sx={{ color: '#fff', fontSize: 30 }} />
                </Box>
              </Box>
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography sx={{ fontSize: 14.5, fontWeight: 600, color: c.text, overflow: 'hidden', textOverflow: 'ellipsis', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>
                  {item.title}
                </Typography>
                <Typography noWrap sx={{ mt: 0.25, fontSize: 13, color: c.text2 }}>
                  {[item.artist?.name, formatDuration(item.duration), fmtBytes(item.size)].filter(Boolean).join(' · ')}
                </Typography>
              </Box>
              <IconButton
                aria-label="Remove download"
                onClick={(e) => {
                  e.stopPropagation()
                  setConfirm(item)
                }}
                sx={{ color: c.text3, '&:hover': { color: c.accent } }}
              >
                <DeleteOutlineRounded />
              </IconButton>
            </Box>
          ))}
        </Box>
      )}

      <Dialog open={!!confirm} onClose={() => setConfirm(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Remove download?</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary">
            <strong style={{ color: c.text }}>{confirm?.title}</strong> will be removed from this device only. It stays in your Xandfy library.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirm(null)}>Cancel</Button>
          <Button
            variant="contained"
            onClick={async () => {
              await remove(confirm.id)
              setConfirm(null)
            }}
          >
            Remove
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}

export default Downloads
