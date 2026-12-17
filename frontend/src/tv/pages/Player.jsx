import { useEffect, useRef, useState, useCallback } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import {
  PlayArrowRounded, PauseRounded, SkipNextRounded, SkipPreviousRounded, Replay10Rounded, Forward10Rounded,
  ShuffleRounded, RepeatRounded, RepeatOneRounded, QueueMusicRounded,
} from '@mui/icons-material'
import api from '../../api/axios'
import { API_BASE } from '../../api/base'
import { usePlayer } from '../../contexts/PlayerContext'
import { useAutofocus, BACK_KEYS } from '../nav'
import { Btn, BackBtn, Grid, ListItem, fmt, thumb } from '../ui'

export const Now = () => {
  const p = usePlayer()
  const navigate = useNavigate()
  const t = p.currentTrack
  useAutofocus(true)
  if (!t || t.media_type === 'video') {
    return (
      <div>
        <div className="tv-bar">
          <BackBtn onClick={() => navigate(-1)} />
        </div>
        <div className="tv-empty">Nothing is playing. Pick a song from Home or Music.</div>
      </div>
    )
  }
  const pct = p.duration ? Math.min(1, p.currentTime / p.duration) : 0
  const Rep = p.repeat === 'one' ? RepeatOneRounded : RepeatRounded
  return (
    <div className="tv-now">
      <div className="cover">{t.thumbnail_path ? <img src={thumb(t.id, 640)} alt="" /> : null}</div>
      <div className="info">
        <div className="tv-sub">
          Now playing &middot; {p.currentIndex + 1} of {p.queue.length}
        </div>
        <div className="nm">{t.title}</div>
        <div className="ar">{t.artist?.name || 'Unknown artist'}</div>
        <div className="tv-prog">
          <i style={{ transform: `scaleX(${pct})` }} />
        </div>
        <div className="tv-times">
          <span>{fmt(p.currentTime)}</span>
          <span>{fmt(p.duration)}</span>
        </div>
        <div className="tv-ctrls">
          <Btn fid="prev" kind="round" icon={SkipPreviousRounded} onClick={p.playPrevious} />
          <Btn fid="back10" kind="round" icon={Replay10Rounded} onClick={() => p.seekBy(-10)} />
          <Btn fid="pp" kind="big round" icon={p.isPlaying ? PauseRounded : PlayArrowRounded} defaultFocus onClick={p.togglePlayPause} />
          <Btn fid="fwd10" kind="round" icon={Forward10Rounded} onClick={() => p.seekBy(10)} />
          <Btn fid="next" kind="round" icon={SkipNextRounded} onClick={p.playNext} />
        </div>
        <div className="tv-ctrls" style={{ marginTop: '0.4rem' }}>
          <Btn fid="shuf" icon={ShuffleRounded} kind={p.shuffle ? 'on' : ''} onClick={p.toggleShuffle}>
            Shuffle {p.shuffle ? 'on' : 'off'}
          </Btn>
          <Btn fid="rep" icon={Rep} kind={p.repeat !== 'off' ? 'on' : ''} onClick={p.cycleRepeat}>
            Repeat {p.repeat}
          </Btn>
          <Btn fid="queue" icon={QueueMusicRounded} onClick={() => navigate('/tv/queue')}>
            Queue
          </Btn>
        </div>
      </div>
    </div>
  )
}

export const Queue = () => {
  const p = usePlayer()
  const navigate = useNavigate()
  useAutofocus(true)
  return (
    <div>
      <div className="tv-bar">
        <BackBtn onClick={() => navigate(-1)} />
        <span className="tv-title" style={{ margin: '0 0 0 0.6rem' }}>
          Queue
        </span>
        <span className="tv-sub">{p.queue.length} songs</span>
      </div>
      {p.queue.length === 0 ? <div className="tv-empty">The queue is empty.</div> : null}
      <Grid
        id="gq"
        items={p.queue}
        cols={1}
        rowRem={6.2}
        has={false}
        focusIndex={Math.max(0, p.currentIndex)}
        render={(t, i) => (
          <ListItem key={`${t.id}-${i}`} fid={`gq:${i}`} item={t} current={i === p.currentIndex} playing={p.isPlaying} defaultFocus={i === p.currentIndex} onClick={() => p.playAt(i)} />
        )}
      />
    </div>
  )
}

// ---- Fullscreen video: the remote's arrows / OK drive the player directly ----
const POS_KEY = 'xandfy-tv-vpos'
const loadPos = () => {
  try {
    return JSON.parse(localStorage.getItem(POS_KEY) || '{}')
  } catch {
    return {}
  }
}
const savePos = (id, t, dur) => {
  try {
    const m = loadPos()
    if (dur && t > dur - 15) delete m[id]
    else m[id] = Math.floor(t)
    const keys = Object.keys(m)
    if (keys.length > 200) delete m[keys[0]]
    localStorage.setItem(POS_KEY, JSON.stringify(m))
  } catch {
    /* ignore */
  }
}

export const Watch = () => {
  const { id } = useParams()
  const navigate = useNavigate()
  const { state } = useLocation()
  const player = usePlayer()
  const vref = useRef(null)
  const [track, setTrack] = useState(null)
  const [paused, setPaused] = useState(false)
  const [t, setT] = useState(0)
  const [dur, setDur] = useState(0)
  const [show, setShow] = useState(true)
  const [flash, setFlash] = useState('')
  const [err, setErr] = useState(false)
  const [buffering, setBuffering] = useState(true)
  const hideT = useRef(0)
  const flashT = useRef(0)
  const seekRun = useRef({ at: 0, dir: 0, n: 0 })
  const list = state?.list
  const idx = state?.idx ?? -1

  const wake = useCallback((sticky) => {
    setShow(true)
    clearTimeout(hideT.current)
    if (!sticky) hideT.current = setTimeout(() => setShow(false), 4000)
  }, [])

  // Music stops when a video starts
  useEffect(() => {
    if (player.isPlaying && player.currentTrack?.media_type !== 'video') player.togglePlayPause()
    api.post(`/tracks/${id}/play`).catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  useEffect(() => {
    let alive = true
    setTrack(null)
    setErr(false)
    setBuffering(true)
    const known = list?.find((x) => String(x.id) === String(id))
    if (known) setTrack(known)
    api.get(`/tracks/${id}`).then((r) => alive && setTrack(r.data)).catch(() => {})
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  const go = useCallback(
    (delta) => {
      if (!list) return
      const n = list[idx + delta]
      if (n) navigate(`/tv/watch/${n.id}`, { replace: true, state: { list, idx: idx + delta } })
      else {
        setFlash(delta > 0 ? 'Last video' : 'First video')
        clearTimeout(flashT.current)
        flashT.current = setTimeout(() => setFlash(''), 1200)
      }
    },
    [list, idx, navigate],
  )

  const say = (msg) => {
    setFlash(msg)
    clearTimeout(flashT.current)
    flashT.current = setTimeout(() => setFlash(''), 900)
  }

  const toggle = useCallback(() => {
    const v = vref.current
    if (!v) return
    if (v.paused) v.play().catch(() => {})
    else v.pause()
  }, [])

  const seekBy = useCallback((dir) => {
    const v = vref.current
    if (!v) return
    const now = Date.now()
    const r = seekRun.current
    r.n = now - r.at < 700 && r.dir === dir ? r.n + 1 : 0
    r.at = now
    r.dir = dir
    const step = 10 * (1 + Math.min(5, Math.floor(r.n / 3)))
    const to = Math.max(0, Math.min((v.duration || 1e9) - 1, v.currentTime + dir * step))
    v.currentTime = to
    setT(to)
    say(`${dir < 0 ? '-' : '+'}${step}s`)
  }, [])

  useEffect(() => {
    document.body.dataset.tvLock = '1'
    const onKey = (e) => {
      const k = e.keyCode
      if (BACK_KEYS.has(k)) {
        e.preventDefault()
        e.stopPropagation()
        navigate(-1)
        return
      }
      const handled = [13, 37, 38, 39, 40, 415, 19, 413, 417, 412, 32].includes(k)
      if (!handled) return
      e.preventDefault()
      e.stopPropagation()
      wake()
      if (k === 37 || k === 412) seekBy(-1)
      else if (k === 39 || k === 417) seekBy(1)
      else if (k === 13 || k === 32) toggle()
      else if (k === 415) vref.current?.paused && toggle()
      else if (k === 19 || k === 413) !vref.current?.paused && toggle()
      else if (k === 38) go(1)
      else if (k === 40) go(-1)
    }
    window.addEventListener('keydown', onKey, true)
    wake()
    return () => {
      window.removeEventListener('keydown', onKey, true)
      delete document.body.dataset.tvLock
      clearTimeout(hideT.current)
      clearTimeout(flashT.current)
    }
  }, [navigate, wake, seekBy, toggle, go])

  // Remember where the video stopped
  useEffect(() => {
    const v = vref.current
    return () => {
      if (v && v.currentTime > 5) savePos(id, v.currentTime, v.duration)
    }
  }, [id])

  const src = `${API_BASE}/tracks/${id}/stream?token=${localStorage.getItem('token')}`
  const pct = dur ? Math.min(1, t / dur) : 0
  return (
    <div className="tv-watch" onMouseMove={() => wake(paused)}>
      <video
        key={id}
        ref={vref}
        src={src}
        autoPlay
        playsInline
        preload="auto"
        onClick={toggle}
        onLoadedMetadata={(e) => {
          setDur(e.target.duration)
          const at = loadPos()[id]
          if (at > 10 && at < e.target.duration - 20) e.target.currentTime = at
        }}
        onTimeUpdate={(e) => {
          setT(e.target.currentTime)
          if (Math.floor(e.target.currentTime) % 5 === 0) savePos(id, e.target.currentTime, e.target.duration)
        }}
        onPlay={() => {
          setPaused(false)
          wake()
        }}
        onPause={() => {
          setPaused(true)
          wake(true)
        }}
        onWaiting={() => setBuffering(true)}
        onPlaying={() => setBuffering(false)}
        onCanPlay={() => setBuffering(false)}
        onEnded={() => (list && list[idx + 1] ? go(1) : navigate(-1))}
        onError={() => {
          setErr(true)
          wake(true)
        }}
      />
      {err ? <div className="tv-center">This video cannot be played on this TV</div> : null}
      {!err && flash ? <div className="tv-center">{flash}</div> : null}
      {!err && !flash && buffering ? <div className="tv-center">Loading...</div> : null}
      {show ? (
        <>
          <div className="tv-ovtop">{track?.title || ''}</div>
          <div className="tv-ov">
            <div className="tv-times" style={{ fontSize: '1.1rem', marginBottom: '0.3rem' }}>
              <span>{fmt(t)}</span>
              <span>{fmt(dur)}</span>
            </div>
            <div className="tv-prog" style={{ margin: 0 }}>
              <i style={{ transform: `scaleX(${pct})` }} />
            </div>
            <div className="tv-ov-btns">
              <Btn fid="w-prev" kind="round" icon={SkipPreviousRounded} onClick={() => go(-1)} data-tv-off="" tabIndex={-1} />
              <Btn fid="w-b10" kind="round" icon={Replay10Rounded} onClick={() => seekBy(-1)} data-tv-off="" tabIndex={-1} />
              <Btn fid="w-pp" kind="round" icon={paused ? PlayArrowRounded : PauseRounded} onClick={toggle} data-tv-off="" tabIndex={-1} />
              <Btn fid="w-f10" kind="round" icon={Forward10Rounded} onClick={() => seekBy(1)} data-tv-off="" tabIndex={-1} />
              <Btn fid="w-next" kind="round" icon={SkipNextRounded} onClick={() => go(1)} data-tv-off="" tabIndex={-1} />
              <span className="tv-hint" style={{ margin: '0 0 0 1rem' }}>
                <span>
                  <b>OK</b> play / pause
                </span>
                <span>
                  <b>&#9664; &#9654;</b> seek 10s
                </span>
                {list && list.length > 1 ? (
                  <span>
                    <b>&#9650; &#9660;</b> next / previous
                  </span>
                ) : null}
                <span>
                  <b>Back</b> exit
                </span>
              </span>
            </div>
          </div>
        </>
      ) : null}
    </div>
  )
}

