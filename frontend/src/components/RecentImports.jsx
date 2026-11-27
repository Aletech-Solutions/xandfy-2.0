import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Box, Typography, LinearProgress } from '@mui/material'
import { ChevronRight } from '@mui/icons-material'
import api from '../api/axios'

const COLORS = { completed: '#4CAF50', failed: '#ef4444', cancelled: '#9E9E9E' }
const LABELS = { starting: 'Starting', fetching_metadata: 'Reading list', downloading: 'Downloading', completed: 'Done', failed: 'Failed', cancelled: 'Cancelled' }

// Running and recent imports (kept on the server for 48 h), refreshed every 5 s.
const RecentImports = () => {
  const navigate = useNavigate()
  const [jobs, setJobs] = useState([])

  useEffect(() => {
    let alive = true
    const load = () => api.get('/youtube/jobs').then((r) => alive && setJobs(r.data)).catch(() => {})
    load()
    const t = setInterval(load, 5000)
    return () => {
      alive = false
      clearInterval(t)
    }
  }, [])

  if (!jobs.length) return null

  return (
    <Box sx={{ mt: 5, maxWidth: 720 }}>
      <Typography sx={{ color: 'rgba(255,255,255,0.55)', fontSize: '0.75rem', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', mb: 1.5 }}>
        Recent imports
      </Typography>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        {jobs.slice(0, 10).map((j) => {
          const running = !COLORS[j.status]
          const c = j.counts || {}
          return (
            <Box
              key={j.job_id}
              onClick={() => navigate(`/import/${j.job_id}`)}
              tabIndex={0}
              role="button"
              onKeyDown={(e) => e.key === 'Enter' && navigate(`/import/${j.job_id}`)}
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 1.5,
                p: 1.5,
                borderRadius: '10px',
                cursor: 'pointer',
                backgroundColor: 'rgba(255,255,255,0.04)',
                border: '1px solid rgba(255,255,255,0.07)',
                '&:hover, &:focus': { backgroundColor: 'rgba(255,255,255,0.08)', outline: 'none' },
              }}
            >
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography noWrap sx={{ color: '#f4f4f5', fontWeight: 600, fontSize: '0.9rem' }}>
                  {j.source_title || j.source_url}
                </Typography>
                <Typography noWrap sx={{ color: 'rgba(255,255,255,0.5)', fontSize: '0.78rem' }}>
                  <Box component="span" sx={{ color: COLORS[j.status] || '#64B5F6', fontWeight: 700 }}>{LABELS[j.status] || j.status}</Box>
                  {' · '}{j.source === 'spotify' ? 'Spotify' : j.media_type === 'video' ? 'Video' : 'Audio'}
                  {j.total_tracks ? ` · ${(c.done || 0) + (c.skipped || 0)}/${j.total_tracks}` : ''}
                  {c.error ? ` · ${c.error} errors` : ''}
                </Typography>
                {running && (
                  <LinearProgress
                    variant="determinate"
                    value={j.progress || 0}
                    sx={{ mt: 0.75, height: 4, borderRadius: 2, backgroundColor: '#2a2a2a', '& .MuiLinearProgress-bar': { backgroundColor: '#ef4444' } }}
                  />
                )}
              </Box>
              <ChevronRight sx={{ color: 'rgba(255,255,255,0.4)' }} />
            </Box>
          )
        })}
      </Box>
    </Box>
  )
}

export default RecentImports
