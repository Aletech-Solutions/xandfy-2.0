import { API_BASE } from '../../api/base'
// Design tokens shared by the theme and the ui/ components.
export const c = {
  bg: '#0a0a0b',
  surface: '#141417',
  surface2: '#1c1c21',
  surface3: '#26262c',
  border: 'rgba(255,255,255,0.07)',
  borderStrong: 'rgba(255,255,255,0.14)',
  text: '#f4f4f5',
  text2: '#a1a1aa',
  text3: '#71717a',
  accent: '#ef4444',
  accentHover: '#dc2626',
  accentSoft: 'rgba(239,68,68,0.14)',
  focus: '#ffffff',
}

export const radius = { sm: 8, md: 12, lg: 16, pill: 999 }

// Keyboard / TV-remote focus: a clean ring, no big zoom
export const focusRing = (focused) =>
  focused
    ? { outline: `2px solid ${c.focus}`, outlineOffset: 3, boxShadow: `0 0 0 6px ${c.accentSoft}` }
    : { outline: 'none' }

export const formatDuration = (seconds) => {
  if (!seconds) return ''
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = Math.floor(seconds % 60)
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  return `${m}:${String(s).padStart(2, '0')}`
}

export const thumbUrl = (id, w = 480) => {
  const backendUrl = API_BASE
  const token = localStorage.getItem('token')
  return `${backendUrl}/tracks/${id}/thumbnail?token=${token}&w=${w}`
}
