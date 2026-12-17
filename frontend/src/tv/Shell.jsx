import { useEffect, useLayoutEffect } from 'react'
import { Outlet, useNavigate } from 'react-router-dom'
import { HomeRounded, MusicNoteRounded, SmartDisplayRounded, QueueMusicRounded, PersonRounded, SearchRounded, PlayArrowRounded, PauseRounded } from '@mui/icons-material'
import { usePlayer } from '../contexts/PlayerContext'
import { nav, useLocKey, useTvKeys } from './nav'
import { Item, Art, tvPlayer, fmt } from './ui'
import './tv.css'

const TABS = [
  ['/', 'Home', HomeRounded],
  ['/tv/music', 'Music', MusicNoteRounded],
  ['/tv/videos', 'Videos', SmartDisplayRounded],
  ['/tv/playlists', 'Playlists', QueueMusicRounded],
  ['/tv/channels', 'Channels', PersonRounded],
  ['/tv/search', 'Search', SearchRounded],
]
const TOP = new Set(TABS.map((t) => t[0]))

// Keeps the latest player context outside React so list screens stay still
const PlayerBridge = () => {
  tvPlayer.current = usePlayer()
  return null
}

const MiniBar = ({ path }) => {
  const { currentTrack: t, isPlaying, togglePlayPause, currentTime, duration } = usePlayer()
  const navigate = useNavigate()
  if (!t || t.media_type === 'video' || path === '/tv/now' || path === '/tv/queue' || path.startsWith('/tv/watch')) return null
  const pct = duration ? Math.min(1, currentTime / duration) : 0
  return (
    <Item fid="mini" className="tv-mini" onClick={() => navigate('/tv/now')}>
      <Art id={t.id} has={!!t.thumbnail_path} w={160} />
      <div className="tx">
        <div className="t">{t.title}</div>
        <div className="tm">{t.artist?.name || 'Unknown artist'} &middot; OK opens Now Playing</div>
      </div>
      <span className="tm" style={{ fontSize: '0.9rem', color: '#a1a1aa' }}>
        {fmt(currentTime)} / {fmt(duration)}
      </span>
      <span
        data-mini-toggle
        onClick={(e) => {
          e.stopPropagation()
          togglePlayPause()
        }}
        style={{ display: 'flex' }}
      >
        {isPlaying ? <PauseRounded /> : <PlayArrowRounded />}
      </span>
      <i className="pg" style={{ transform: `scaleX(${pct})` }} />
    </Item>
  )
}

const TVShell = () => {
  const loc = useLocKey()
  const navigate = useNavigate()
  const path = loc.pathname.replace(/\/$/, '') || '/'

  useLayoutEffect(() => {
    document.documentElement.classList.add('tv-mode')
    return () => document.documentElement.classList.remove('tv-mode')
  }, [])

  // Back / Escape: one screen back. (The hub catches Back itself and
  // calls history.back(); this covers running outside the hub.)
  useTvKeys(() => {
    if (path === '/') return
    if (window.history.state && window.history.state.idx > 0) navigate(-1)
    else navigate('/', { replace: true })
  })

  // Remote media keys
  useEffect(() => {
    const onKey = (e) => {
      const p = tvPlayer.current
      if (!p || !p.currentTrack || p.currentTrack.media_type === 'video' || document.body.dataset.tvLock) return
      if (e.keyCode === 415 && !p.isPlaying) p.togglePlayPause()
      else if ((e.keyCode === 19 || e.keyCode === 413) && p.isPlaying) p.togglePlayPause()
      else if (e.keyCode === 417) p.seekBy(10)
      else if (e.keyCode === 412) p.seekBy(-10)
      else if (e.keyCode === 424) p.playNext()
      else if (e.keyCode === 423) p.playPrevious()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const goTab = (to) => {
    nav.fromTab = true
    if (to === path) return
    if (to === '/') {
      if (window.history.state && window.history.state.idx > 0) navigate(-1)
      else navigate('/', { replace: true })
    } else if (path === '/') navigate(to)
    else navigate(to, { replace: true })
  }

  return (
    <div className="tv-root">
      <PlayerBridge />
      {TOP.has(path) ? (
        <div className="tv-top">
          <img className="tv-logo" src="/xandfy-logo.svg" alt="Xandfy" />
          {TABS.map(([to, label, Icon]) => (
            <Item key={to} fid={`tab-${label}`} className="tv-tab" onClick={() => goTab(to)} {...(to === path ? { 'data-tab-active': '' } : {})}>
              <Icon />
              {label}
            </Item>
          ))}
        </div>
      ) : null}
      <div className="tv-main" data-vscroll>
        <Outlet />
      </div>
      <MiniBar path={path} />
    </div>
  )
}

export default TVShell
