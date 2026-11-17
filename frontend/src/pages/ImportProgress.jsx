import { useState, useEffect, useRef, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { Box, Typography, LinearProgress, Alert, Chip, CircularProgress } from '@mui/material'
import {
  CheckCircle as CheckIcon,
  Error as ErrorIcon,
  CloudDownload as DownloadIcon,
  PlaylistPlay as PlaylistIcon,
  Home as HomeIcon,
  Cancel as CancelIcon,
  LibraryAddCheck as SkippedIcon,
  Schedule as QueuedIcon,
  Add as AddIcon,
} from '@mui/icons-material'
import api from '../api/axios'
import { useTVNavigation } from '../hooks/useTVNavigation'

const FINAL = ['completed', 'failed', 'cancelled']

const STATUS_LABEL = {
  starting: 'Starting',
  fetching_metadata: 'Reading list',
  downloading: 'Downloading',
  completed: 'Completed',
  failed: 'Failed',
  cancelled: 'Cancelled',
}

const STATUS_COLOR = {
  completed: '#4CAF50',
  failed: '#E53935',
  cancelled: '#9E9E9E',
}

const ActionButton = ({ children, onClick, focused, buttonRef, icon: Icon, variant = 'contained' }) => (
  <Box
    ref={buttonRef}
    onClick={onClick}
    tabIndex={0}
    role="button"
    onKeyDown={(e) => e.key === 'Enter' && onClick()}
    sx={{
      px: { xs: 2.5, md: 4 },
      py: { xs: 1.25, md: 2 },
      cursor: 'pointer',
      backgroundColor: variant === 'contained' ? (focused ? '#d32f2f' : '#E53935') : 'rgba(255,255,255,0.08)',
      borderRadius: '12px',
      outline: focused ? '3px solid #fff' : 'none',
      outlineOffset: '3px',
      transition: 'background-color 0.15s ease, transform 0.15s ease',
      transform: focused ? 'scale(1.04)' : 'none',
      display: 'flex',
      alignItems: 'center',
      gap: 1,
      '&:hover': { backgroundColor: variant === 'contained' ? '#c62828' : 'rgba(255,255,255,0.14)' },
    }}
  >
    {Icon && <Icon sx={{ fontSize: { xs: 20, md: 26 }, color: '#fff' }} />}
    <Typography sx={{ color: '#fff', fontWeight: 700, fontSize: { xs: '0.95rem', md: '1.15rem' }, whiteSpace: 'nowrap' }}>
      {children}
    </Typography>
  </Box>
)

const ItemIcon = ({ status, percent }) => {
  const size = { xs: 22, md: 28 }
  if (status === 'done') return <CheckIcon sx={{ color: '#4CAF50', fontSize: size }} />
  if (status === 'skipped') return <SkippedIcon sx={{ color: '#64B5F6', fontSize: size }} />
  if (status === 'error') return <ErrorIcon sx={{ color: '#E53935', fontSize: size }} />
  if (status === 'cancelled') return <CancelIcon sx={{ color: '#757575', fontSize: size }} />
  if (status === 'queued') return <QueuedIcon sx={{ color: 'rgba(255,255,255,0.35)', fontSize: size }} />
  return (
    <Box sx={{ position: 'relative', display: 'inline-flex', width: 28, height: 28, alignItems: 'center', justifyContent: 'center' }}>
      <CircularProgress
        size={28}
        thickness={5}
        variant={percent > 0 ? 'determinate' : 'indeterminate'}
        value={percent}
        sx={{ color: '#E53935' }}
      />
    </Box>
  )
}

const ImportProgress = () => {
  const { jobId } = useParams()
  const navigate = useNavigate()
  const [job, setJob] = useState(null)
  const [connError, setConnError] = useState(null)
  const [cancelling, setCancelling] = useState(false)
  const [filter, setFilter] = useState('all')
  const retryRef = useRef(0)

  // Live updates over SSE; reconnects with backoff. Each message is the full
  // job state, so nothing is lost while disconnected.
  useEffect(() => {
    let es = null
    let timer = null
    let closed = false
    const backendUrl = window.location.origin.replace(':8548', ':8547')

    const connect = () => {
      const token = localStorage.getItem('token')
      es = new EventSource(`${backendUrl}/youtube/jobs/${jobId}/stream?token=${token}`)
      es.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data)
          if (data.error) {
            setConnError(data.error)
            return
          }
          retryRef.current = 0
          setConnError(null)
          setJob(data)
          if (FINAL.includes(data.status)) {
            closed = true
            es.close()
          }
        } catch (err) {
          console.error('Bad SSE message', err)
        }
      }
      es.onerror = () => {
        es.close()
        if (closed) return
        retryRef.current += 1
        const delay = Math.min(15000, 1000 * 2 ** Math.min(retryRef.current, 4))
        setConnError(`Connection lost, reconnecting in ${Math.round(delay / 1000)} s...`)
        timer = setTimeout(async () => {
          // Job unknown (e.g. server restarted)? Stop retrying.
          try {
            await api.get(`/youtube/jobs/${jobId}`)
          } catch (e) {
            if (e.response?.status === 404) {
              closed = true
              setConnError('This import is no longer on the server (it may have restarted).')
              return
            }
          }
          if (!closed) connect()
        }, delay)
      }
    }
    connect()
    return () => {
      closed = true
      if (es) es.close()
      if (timer) clearTimeout(timer)
    }
  }, [jobId])

  const handleCancel = useCallback(async () => {
    setCancelling(true)
    try {
      await api.post(`/youtube/jobs/${jobId}/cancel`)
    } catch (e) {
      setCancelling(false)
    }
  }, [jobId])

  const status = job?.status || 'starting'
  const isFinal = FINAL.includes(status)
  const counts = job?.counts || {}
  const items = job?.items || []
  const finished = (counts.done || 0) + (counts.skipped || 0) + (counts.error || 0)

  const buttons = []
  if (!isFinal) buttons.push({ id: 'cancel', label: cancelling ? 'Cancelling...' : 'Cancel', action: handleCancel, icon: CancelIcon, variant: 'outlined' })
  if (isFinal && job?.playlist_id) buttons.push({ id: 'view', label: 'View playlist', action: () => navigate(`/playlist/${job.playlist_id}`), icon: PlaylistIcon })
  if (isFinal) buttons.push({ id: 'again', label: 'New import', action: () => navigate('/import'), icon: AddIcon, variant: job?.playlist_id ? 'outlined' : 'contained' })
  if (isFinal) buttons.push({ id: 'home', label: 'Home', action: () => navigate('/'), icon: HomeIcon, variant: 'outlined' })

  const buttonNav = useTVNavigation({
    totalItems: buttons.length,
    onSelect: (i) => buttons[i]?.action(),
    enabled: buttons.length > 0,
    categoryMode: true,
  })

  // Running items first, then errors, then the rest in list order
  const order = { downloading: 0, error: 1, queued: 2, done: 3, skipped: 3, cancelled: 4 }
  const shown = items
    .filter((i) => filter === 'all' || (filter === 'error' ? i.status === 'error' : filter === 'active' ? ['downloading', 'queued'].includes(i.status) : ['done', 'skipped'].includes(i.status)))
    .slice()
    .sort((a, b) => (isFinal ? a.index - b.index : (order[a.status] - order[b.status]) || a.index - b.index))

  const badgeColor = STATUS_COLOR[status] || '#2196F3'

  return (
    <Box sx={{ pb: 6, maxWidth: 1200, mx: 'auto' }}>
      {/* Header */}
      <Box
        sx={{
          display: 'flex',
          alignItems: { xs: 'flex-start', sm: 'center' },
          flexDirection: { xs: 'column', sm: 'row' },
          gap: { xs: 1.5, sm: 2.5 },
          pl: { xs: 7, md: 0 }, // room for the mobile menu button
          mb: { xs: 2.5, md: 4 },
        }}
      >
        <DownloadIcon sx={{ fontSize: { xs: 36, md: 52 }, color: '#E53935', display: { xs: 'none', sm: 'block' } }} />
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography sx={{ fontWeight: 800, color: '#fff', letterSpacing: '-0.02em', fontSize: { xs: '1.5rem', md: '2.4rem' }, lineHeight: 1.2 }}>
            {job?.media_type === 'video' ? 'Importing videos' : 'Importing music'}
          </Typography>
          <Typography noWrap sx={{ color: 'rgba(255,255,255,0.6)', fontSize: { xs: '0.85rem', md: '1.05rem' } }}>
            {job?.source_title || job?.source_url || jobId}
            {job?.video_quality ? ` · ${job.video_quality}` : ''}
          </Typography>
        </Box>
        <Box sx={{ px: 2, py: 0.75, borderRadius: '8px', border: `2px solid ${badgeColor}`, backgroundColor: `${badgeColor}22` }}>
          <Typography sx={{ color: '#fff', fontWeight: 700, fontSize: { xs: '0.9rem', md: '1.1rem' } }}>{STATUS_LABEL[status] || status}</Typography>
        </Box>
      </Box>

      {connError && (
        <Alert severity={isFinal ? 'error' : 'warning'} sx={{ mb: 2.5 }}>{connError}</Alert>
      )}
      {status === 'failed' && job?.errors?.length > 0 && (
        <Alert severity="error" sx={{ mb: 2.5, wordBreak: 'break-word' }}>{job.errors[job.errors.length - 1]}</Alert>
      )}

      {/* Progress card */}
      <Box sx={{ backgroundColor: '#1a1a1a', borderRadius: '16px', p: { xs: 2, md: 4 }, mb: 3, border: '1px solid rgba(255,255,255,0.08)' }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 2, mb: 1.5 }}>
          <Typography sx={{ color: '#fff', fontSize: { xs: '1rem', md: '1.3rem' }, fontWeight: 600, minWidth: 0, wordBreak: 'break-word' }}>
            {job?.message || 'Starting...'}
          </Typography>
          <Typography sx={{ color: '#E53935', fontSize: { xs: '1.4rem', md: '2rem' }, fontWeight: 800, fontFamily: 'monospace' }}>
            {job?.progress ?? 0}%
          </Typography>
        </Box>
        <LinearProgress
          variant={status === 'fetching_metadata' || !job ? 'indeterminate' : 'determinate'}
          value={job?.progress ?? 0}
          sx={{ height: { xs: 10, md: 16 }, borderRadius: 8, backgroundColor: '#282828', '& .MuiLinearProgress-bar': { backgroundColor: '#E53935', borderRadius: 8 } }}
        />
        {items.length > 0 && (
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mt: 2 }}>
            {[
              ['all', `All ${items.length}`],
              ['active', `Active ${(counts.downloading || 0) + (counts.queued || 0)}`],
              ['ok', `Done ${(counts.done || 0) + (counts.skipped || 0)}`],
              ['error', `Errors ${counts.error || 0}`],
            ].map(([key, label]) => (
              <Chip
                key={key}
                label={label}
                onClick={() => setFilter(key)}
                size="small"
                sx={{
                  fontWeight: 600,
                  color: '#fff',
                  backgroundColor: filter === key ? '#E53935' : 'rgba(255,255,255,0.08)',
                  '&:hover': { backgroundColor: filter === key ? '#d32f2f' : 'rgba(255,255,255,0.15)' },
                }}
              />
            ))}
            <Typography sx={{ ml: 'auto', color: 'rgba(255,255,255,0.5)', fontFamily: 'monospace', alignSelf: 'center' }}>
              {finished}/{items.length}
            </Typography>
          </Box>
        )}
      </Box>

      {/* Buttons */}
      {buttons.length > 0 && (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5, justifyContent: { xs: 'stretch', sm: 'center' }, mb: 3 }}>
          {buttons.map((b, i) => (
            <ActionButton key={b.id} onClick={b.action} icon={b.icon} variant={b.variant} focused={buttonNav.focusedIndex === i} buttonRef={(el) => buttonNav.registerItem(i, el)}>
              {b.label}
            </ActionButton>
          ))}
        </Box>
      )}

      {/* Items */}
      {shown.length > 0 && (
        <Box sx={{ backgroundColor: '#1a1a1a', borderRadius: '16px', p: { xs: 1, md: 2 }, border: '1px solid rgba(255,255,255,0.08)' }}>
          {shown.map((t) => (
            <Box
              key={t.index}
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: { xs: 1.25, md: 2 },
                px: { xs: 1, md: 2 },
                py: { xs: 1, md: 1.5 },
                borderRadius: '10px',
                '&:not(:last-of-type)': { borderBottom: '1px solid rgba(255,255,255,0.04)' },
              }}
            >
              <Typography sx={{ color: 'rgba(255,255,255,0.35)', fontFamily: 'monospace', minWidth: { xs: 26, md: 36 }, fontSize: { xs: '0.8rem', md: '1rem' } }}>
                {t.index + 1}
              </Typography>
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography noWrap sx={{ color: t.status === 'error' ? '#EF9A9A' : '#f0f0f0', fontWeight: 600, fontSize: { xs: '0.9rem', md: '1.05rem' } }}>
                  {t.name}
                </Typography>
                <Typography noWrap sx={{ color: 'rgba(255,255,255,0.5)', fontSize: { xs: '0.75rem', md: '0.9rem' } }}>
                  {t.status === 'error' ? t.error : t.status === 'skipped' ? `${t.artist} · already in library` : t.status === 'downloading' ? `${t.artist} · ${t.percent || 0}%` : t.artist}
                </Typography>
                {t.status === 'downloading' && (
                  <LinearProgress
                    variant={t.percent > 0 ? 'determinate' : 'indeterminate'}
                    value={t.percent || 0}
                    sx={{ mt: 0.75, height: 4, borderRadius: 2, backgroundColor: '#2a2a2a', '& .MuiLinearProgress-bar': { backgroundColor: '#E53935' } }}
                  />
                )}
              </Box>
              <ItemIcon status={t.status} percent={t.percent || 0} />
            </Box>
          ))}
        </Box>
      )}
    </Box>
  )
}

export default ImportProgress
