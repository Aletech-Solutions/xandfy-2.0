import { createContext, useContext, useState, useRef, useEffect, useCallback } from 'react'
import api from '../api/axios'
import { useOffline } from './OfflineContext'
import { API_BASE } from '../api/base'

const PlayerContext = createContext()

export const usePlayer = () => {
  const context = useContext(PlayerContext)
  if (!context) {
    throw new Error('usePlayer must be used within PlayerProvider')
  }
  return context
}

const STORE_KEY = 'xandfy-player-v1'
const MAX_SAVED_QUEUE = 300

const loadSaved = () => {
  try {
    return JSON.parse(localStorage.getItem(STORE_KEY) || '{}') || {}
  } catch {
    return {}
  }
}

const shuffled = (arr) => {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

const streamUrlFor = (track) =>
  `${API_BASE}/tracks/${track.id}/stream?token=${localStorage.getItem('token')}`

export const thumbUrlFor = (track, w = 160) =>
  track?.thumbnail_path
    ? `${API_BASE}/tracks/${track.id}/thumbnail?token=${localStorage.getItem('token')}&w=${w}`
    : null

export const PlayerProvider = ({ children }) => {
  const saved = useRef(loadSaved()).current
  const [currentTrack, setCurrentTrack] = useState(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [duration, setDuration] = useState(0)
  const [currentTime, setCurrentTime] = useState(0)
  const [queue, setQueueState] = useState([])
  const [currentIndex, setCurrentIndex] = useState(-1)
  const [volume, setVolumeState] = useState(saved.volume ?? 1)
  const [muted, setMuted] = useState(!!saved.muted)
  const [shuffle, setShuffle] = useState(!!saved.shuffle)
  const [repeat, setRepeat] = useState(saved.repeat || 'off') // off | all | one
  const [queueOpen, setQueueOpen] = useState(false)
  const audioRef = useRef(new Audio())
  const offline = useOffline()
  const videoRef = useRef(null) // For video playback

  // Latest values for event handlers that outlive a render (audio 'ended', media keys)
  const st = useRef({})
  st.current = { queue, currentIndex, repeat, shuffle, currentTrack, isPlaying }
  // Queue order before shuffle was switched on, so switching it off restores it
  const unshuffledRef = useRef(null)
  const lastSaveRef = useRef(0)

  const recordPlay = (trackId) => {
    api.post(`/tracks/${trackId}/play`).catch(() => {})
  }

  const loadInto = async (track, { autoplay = true, startAt = 0 } = {}) => {
    let src = streamUrlFor(track)
    // Saved on this device? Play the local copy (works offline, saves data)
    if (offline?.downloads[track.id]) {
      const local = await offline.mediaUrl(track.id)
      if (local) src = local
    }
    const audio = audioRef.current
    audio.pause()
    audio.src = src
    if (startAt > 0) {
      const jump = () => {
        audio.currentTime = startAt
        audio.removeEventListener('loadedmetadata', jump)
      }
      audio.addEventListener('loadedmetadata', jump)
      setCurrentTime(startAt)
    } else {
      setCurrentTime(0)
    }
    if (autoplay) {
      await audio.play()
      setIsPlaying(true)
    } else {
      setIsPlaying(false)
    }
  }

  const playTrack = async (track, trackQueue = [], startIndex = 0) => {
    try {
      let q = trackQueue.length > 0 ? trackQueue : [track]
      let idx = trackQueue.length > 0 ? startIndex : 0
      unshuffledRef.current = null
      if (st.current.shuffle && q.length > 1) {
        unshuffledRef.current = q
        q = [q[idx], ...shuffled(q.filter((_, i) => i !== idx))]
        idx = 0
      }
      setCurrentTrack(track)
      setQueueState(q)
      setCurrentIndex(idx)

      if (track.media_type === 'video') {
        audioRef.current.pause()
        setIsPlaying(true)
      } else {
        await loadInto(track)
      }
      recordPlay(track.id)
    } catch (error) {
      console.error('Error playing track:', error)
      setIsPlaying(false)
    }
  }

  // Jump to a position in the current queue without rebuilding it
  const playAt = async (index) => {
    const { queue: q } = st.current
    const track = q[index]
    if (!track) return
    setCurrentTrack(track)
    setCurrentIndex(index)
    try {
      if (track.media_type === 'video') {
        audioRef.current.pause()
        setIsPlaying(true)
      } else {
        await loadInto(track)
      }
      recordPlay(track.id)
    } catch (error) {
      console.error('Error playing track:', error)
      setIsPlaying(false)
    }
  }

  const togglePlayPause = async () => {
    const audio = audioRef.current
    if (!st.current.currentTrack) return
    if (!audio.paused) {
      audio.pause()
      setIsPlaying(false)
    } else {
      try {
        await audio.play()
        setIsPlaying(true)
      } catch (e) {
        console.error(e)
      }
    }
  }

  const playNext = (auto = false) => {
    const { queue: q, currentIndex: i, repeat: r } = st.current
    if (auto && r === 'one') {
      audioRef.current.currentTime = 0
      audioRef.current.play().catch(() => {})
      return
    }
    if (i < q.length - 1) playAt(i + 1)
    else if (r !== 'off' && q.length > 0) playAt(0)
    else if (auto) setIsPlaying(false)
  }

  const playPrevious = () => {
    const { currentIndex: i, queue: q, repeat: r } = st.current
    // Like every music app: first press restarts the song, second goes back
    if (audioRef.current.currentTime > 3 || (i <= 0 && r === 'off')) {
      audioRef.current.currentTime = 0
      setCurrentTime(0)
      return
    }
    if (i > 0) playAt(i - 1)
    else playAt(q.length - 1)
  }

  const seek = (time) => {
    const t = Math.max(0, Math.min(time, audioRef.current.duration || time))
    audioRef.current.currentTime = t
    setCurrentTime(t)
  }

  const seekBy = (delta) => seek(audioRef.current.currentTime + delta)

  const setVolume = (v) => {
    const nv = Math.max(0, Math.min(1, v))
    setVolumeState(nv)
    if (nv > 0 && muted) setMuted(false)
  }

  const toggleMute = () => setMuted((m) => !m)

  const toggleShuffle = () => {
    const { queue: q, currentIndex: i, shuffle: on } = st.current
    if (!on) {
      if (q.length > 1 && i >= 0) {
        unshuffledRef.current = q
        const rest = shuffled(q.filter((_, k) => k !== i))
        setQueueState([q[i], ...rest])
        setCurrentIndex(0)
      }
      setShuffle(true)
    } else {
      const orig = unshuffledRef.current
      const cur = q[i]
      if (orig && cur) {
        // Keep anything added to the queue while shuffled
        const extra = q.filter((t) => !orig.some((o) => o.id === t.id))
        const restored = [...orig, ...extra]
        setQueueState(restored)
        setCurrentIndex(Math.max(0, restored.findIndex((t) => t.id === cur.id)))
      }
      unshuffledRef.current = null
      setShuffle(false)
    }
  }

  const cycleRepeat = () => setRepeat((r) => (r === 'off' ? 'all' : r === 'all' ? 'one' : 'off'))

  // Queue editing ---------------------------------------------------------
  const playNextInQueue = (track) => {
    const { queue: q, currentIndex: i, currentTrack: ct } = st.current
    if (!ct) return playTrack(track)
    const without = q.filter((t, k) => k <= i || t.id !== track.id)
    without.splice(i + 1, 0, track)
    setQueueState(without)
  }

  const addToQueue = (track) => {
    const { queue: q, currentTrack: ct } = st.current
    if (!ct) return playTrack(track)
    setQueueState([...q, track])
  }

  const removeFromQueue = (index) => {
    const { queue: q, currentIndex: i } = st.current
    if (index === i) return
    setQueueState(q.filter((_, k) => k !== index))
    if (index < i) setCurrentIndex(i - 1)
  }

  const moveInQueue = (from, to) => {
    const { queue: q, currentIndex: i } = st.current
    if (to < 0 || to >= q.length || from === to) return
    const next = [...q]
    const [item] = next.splice(from, 1)
    next.splice(to, 0, item)
    setQueueState(next)
    if (from === i) setCurrentIndex(to)
    else if (from < i && to >= i) setCurrentIndex(i - 1)
    else if (from > i && to <= i) setCurrentIndex(i + 1)
  }

  const clearUpcoming = () => {
    const { queue: q, currentIndex: i } = st.current
    setQueueState(q.slice(0, i + 1))
  }

  // Kept for callers that set the queue directly
  const setQueue = (q) => setQueueState(q)

  // Audio element wiring --------------------------------------------------
  useEffect(() => {
    const audio = audioRef.current
    audio.preload = 'auto'
    const onMeta = () => setDuration(audio.duration)
    const onTime = () => {
      setCurrentTime(audio.currentTime)
      const now = Date.now()
      if (now - lastSaveRef.current > 5000) {
        lastSaveRef.current = now
        persist()
      }
    }
    const onEnded = () => playNext(true)
    // The video page drives isPlaying itself; only mirror the audio element for songs
    const isAudio = () => st.current.currentTrack?.media_type !== 'video'
    const onPlay = () => isAudio() && setIsPlaying(true)
    const onPause = () => isAudio() && setIsPlaying(false)
    audio.addEventListener('loadedmetadata', onMeta)
    audio.addEventListener('timeupdate', onTime)
    audio.addEventListener('ended', onEnded)
    audio.addEventListener('play', onPlay)
    audio.addEventListener('pause', onPause)
    return () => {
      audio.removeEventListener('loadedmetadata', onMeta)
      audio.removeEventListener('timeupdate', onTime)
      audio.removeEventListener('ended', onEnded)
      audio.removeEventListener('play', onPlay)
      audio.removeEventListener('pause', onPause)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    audioRef.current.volume = volume
    audioRef.current.muted = muted
  }, [volume, muted])

  // Persistence: resume where you left off after a reload -----------------
  const persist = useCallback(() => {
    try {
      const { queue: q, currentIndex: i, currentTrack: ct } = st.current
      const base = { volume, muted, shuffle, repeat }
      if (ct && ct.media_type !== 'video' && i >= 0) {
        // Keep a window of the queue around the current song so storage stays small
        const start = Math.max(0, i - 50)
        const slice = q.slice(start, start + MAX_SAVED_QUEUE)
        base.queue = slice
        base.index = i - start
        base.time = audioRef.current.currentTime || 0
      }
      localStorage.setItem(STORE_KEY, JSON.stringify(base))
    } catch {
      /* storage full or blocked: not important */
    }
  }, [volume, muted, shuffle, repeat])

  useEffect(() => {
    persist()
  }, [persist, queue, currentIndex, currentTrack])

  useEffect(() => {
    const onHide = () => persist()
    window.addEventListener('pagehide', onHide)
    document.addEventListener('visibilitychange', onHide)
    return () => {
      window.removeEventListener('pagehide', onHide)
      document.removeEventListener('visibilitychange', onHide)
    }
  }, [persist])

  // Restore the last song (paused) once, if the user is logged in
  useEffect(() => {
    const q = saved.queue
    if (!localStorage.getItem('token') || !Array.isArray(q) || !q.length) return
    const i = Math.min(Math.max(0, saved.index || 0), q.length - 1)
    const track = q[i]
    if (!track || track.media_type === 'video') return
    setQueueState(q)
    setCurrentIndex(i)
    setCurrentTrack(track)
    loadInto(track, { autoplay: false, startAt: saved.time || 0 }).catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Lock screen / notification / headset / media-key controls -------------
  useEffect(() => {
    if (!('mediaSession' in navigator)) return
    const ms = navigator.mediaSession
    if (!currentTrack || currentTrack.media_type === 'video') {
      ms.metadata = null
      return
    }
    const art = thumbUrlFor(currentTrack, 512)
    try {
      ms.metadata = new window.MediaMetadata({
        title: currentTrack.title || '',
        artist: currentTrack.artist?.name || '',
        album: 'Xandfy',
        artwork: art ? [{ src: art, sizes: '512x512', type: 'image/jpeg' }] : [],
      })
    } catch {
      /* old browsers */
    }
    const handlers = {
      play: () => togglePlayPause(),
      pause: () => togglePlayPause(),
      previoustrack: () => playPrevious(),
      nexttrack: () => playNext(),
      seekbackward: (d) => seekBy(-(d.seekOffset || 10)),
      seekforward: (d) => seekBy(d.seekOffset || 10),
      seekto: (d) => seek(d.seekTime),
    }
    for (const [k, fn] of Object.entries(handlers)) {
      try {
        ms.setActionHandler(k, fn)
      } catch {
        /* unsupported action */
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentTrack])

  useEffect(() => {
    if ('mediaSession' in navigator) {
      navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused'
    }
  }, [isPlaying])

  useEffect(() => {
    if (!('mediaSession' in navigator) || !duration || !isFinite(duration)) return
    try {
      navigator.mediaSession.setPositionState({
        duration,
        position: Math.min(currentTime, duration),
        playbackRate: 1,
      })
    } catch {
      /* ignore */
    }
    // Only every few seconds is needed; the OS interpolates
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [duration, Math.floor(currentTime / 5)])

  // Tab title shows what is playing
  useEffect(() => {
    if (currentTrack && currentTrack.media_type !== 'video' && isPlaying) {
      document.title = `▶ ${currentTrack.title}${currentTrack.artist?.name ? ' · ' + currentTrack.artist.name : ''} — Xandfy`
    } else {
      document.title = 'Xandfy'
    }
  }, [currentTrack, isPlaying])

  // Keyboard shortcuts (ignored while typing, and arrows stay with TV navigation)
  useEffect(() => {
    const onKey = (e) => {
      const t = e.target
      const tag = (t?.tagName || '').toLowerCase()
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || t?.isContentEditable) return
      if (e.ctrlKey || e.metaKey || e.altKey) return
      const ct = st.current.currentTrack
      // The video page has its own controls
      if (!ct || ct.media_type === 'video' || window.location.pathname.startsWith('/video/')) return
      switch (e.key) {
        case ' ':
        case 'k':
          // Space on a focused button should click the button, not pause
          if (e.key === ' ' && (tag === 'button' || t?.getAttribute?.('role') === 'button')) return
          e.preventDefault()
          togglePlayPause()
          break
        case 'n':
        case 'N':
          playNext()
          break
        case 'p':
        case 'P':
          playPrevious()
          break
        case 'm':
          toggleMute()
          break
        case 'l':
          seekBy(10)
          break
        case 'j':
          seekBy(-10)
          break
        case 's':
          toggleShuffle()
          break
        case 'r':
          cycleRepeat()
          break
        case 'q':
          setQueueOpen((o) => !o)
          break
        default:
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const value = {
    currentTrack,
    setCurrentTrack,
    isPlaying,
    setIsPlaying,
    duration,
    currentTime,
    queue,
    currentIndex,
    setQueue,
    playTrack,
    playAt,
    togglePlayPause,
    playNext: () => playNext(false),
    playPrevious,
    seek,
    seekBy,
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
    playNextInQueue,
    addToQueue,
    removeFromQueue,
    moveInQueue,
    clearUpcoming,
    videoRef,
  }

  return <PlayerContext.Provider value={value}>{children}</PlayerContext.Provider>
}
