import { useEffect, useLayoutEffect, useRef, useState, useCallback } from 'react'
import { MusicNoteRounded, SmartDisplayRounded, EqualizerRounded, QueueMusicRounded, PersonRounded } from '@mui/icons-material'
import api from '../api/axios'
import { API_BASE } from '../api/base'
import { getSavedFid } from './nav'

export const remPx = () => parseFloat(getComputedStyle(document.documentElement).fontSize) || 24

export const fmt = (s) => {
  if (!s || !isFinite(s)) return '0:00'
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = Math.floor(s % 60)
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}` : `${m}:${String(sec).padStart(2, '0')}`
}

export const thumb = (id, w = 320) => `${API_BASE}/tracks/${id}/thumbnail?token=${localStorage.getItem('token')}&w=${w}`

// Artwork with a placeholder behind it; the image is small and lazy
export const Art = ({ id, has = true, w = 320, video, children, className = '' }) => (
  <div className={`tv-art ${className}`}>
    <div className="ph">{video ? <SmartDisplayRounded /> : <MusicNoteRounded />}</div>
    {id && has ? <img src={thumb(id, w)} loading="lazy" decoding="async" alt="" /> : null}
    {children}
  </div>
)

export const Item = ({ fid, onClick, className = '', children, defaultFocus, style, ...rest }) => (
  <div
    data-tv
    data-fid={fid}
    {...(defaultFocus ? { 'data-tv-default': '' } : {})}
    tabIndex={0}
    role="button"
    className={className}
    style={style}
    onClick={onClick}
    onMouseEnter={(e) => {
      // Magic Remote pointer: hovering moves focus
      if (document.activeElement !== e.currentTarget) e.currentTarget.focus({ preventScroll: true })
    }}
    {...rest}
  >
    {children}
  </div>
)

export const Btn = ({ icon: Icon, children, kind = '', ...p }) => (
  <Item {...p} className={`tv-btn ${kind} ${p.className || ''}`}>
    {Icon ? <Icon /> : null}
    {children}
  </Item>
)

export const trackMeta = (t) => t?.artist?.name || t?.channel?.name || ''

// Square / wide card used in rows and grids
export const Card = ({ fid, item, wide, onClick, title, subtitle, art, badge, defaultFocus, entity }) => {
  const video = item?.media_type === 'video'
  const w = wide || video
  return (
    <Item fid={fid} onClick={onClick} className={`tv-card${w ? ' wide' : ''}`} defaultFocus={defaultFocus}>
      {entity === 'channel' || entity === 'playlist' ? (
        <Art id={art} has={!!art} w={w ? 480 : 320} video={false}>
          {entity === 'channel' && !art ? (
            <div className="ph">
              <PersonRounded />
            </div>
          ) : entity === 'playlist' && !art ? (
            <div className="ph">
              <QueueMusicRounded />
            </div>
          ) : null}
          {badge ? <span className="tv-badge">{badge}</span> : null}
        </Art>
      ) : (
        <Art id={item.id} has={!!item.thumbnail_path} w={w ? 480 : 320} video={video}>
          {badge || item.duration ? <span className="tv-badge">{badge || fmt(item.duration)}</span> : null}
        </Art>
      )}
      <div className="tv-label">{title ?? item.title}</div>
      <div className="tv-meta">{subtitle ?? trackMeta(item)}</div>
    </Item>
  )
}

export const ListItem = ({ fid, item, onClick, current, playing, style, defaultFocus, subtitle }) => {
  const video = item.media_type === 'video'
  return (
    <Item fid={fid} onClick={onClick} className={`tv-item${current ? ' cur' : ''}`} style={style} defaultFocus={defaultFocus}>
      <Art id={item.id} has={!!item.thumbnail_path} w={160} video={video} className={video ? 'v' : ''} />
      <div className="tx">
        <div className="t">{item.title}</div>
        <div className="tv-meta">{subtitle ?? ((video ? 'Video' : 'Music') + (trackMeta(item) ? ' - ' + trackMeta(item) : ''))}</div>
      </div>
      {current && playing ? (
        <span className="eq">
          <EqualizerRounded />
        </span>
      ) : null}
      <span className="dur">{fmt(item.duration)}</span>
    </Item>
  )
}

// Latest player context, kept outside React so list screens do not
// re-render on every playback tick (the Shell bridges it)
export const tvPlayer = { current: null }

export const Row = ({ title, children }) => (
  <div>
    <div className="tv-row-title">{title}</div>
    <div className="tv-row" data-hscroll>
      {children}
    </div>
  </div>
)

// Lists are cached between visits so Back shows them instantly with focus restored
const cache = new Map()
const TTL = 3 * 60 * 1000

const freshOf = (key) => {
  const h = cache.get(key)
  return h && Date.now() - h.at < TTL ? h.s : null
}
const blank = { items: [], total: 0, has: true, loading: false, loaded: false }

export const usePaged = (key, fetchPage, pageSize = 60) => {
  const [store, setStore] = useState({ key, ...(freshOf(key) || blank) })
  const cur = store.key === key ? store : { key, ...(freshOf(key) || blank) }
  const st = useRef(cur)
  st.current = cur
  const keyRef = useRef(key)
  keyRef.current = key
  const busy = useRef(null)
  const fetchRef = useRef(fetchPage)
  fetchRef.current = fetchPage

  const more = useCallback(async () => {
    if (busy.current === key || !st.current.has) return
    busy.current = key
    setStore((s) => ({ ...(s.key === key ? s : st.current), key, loading: true }))
    try {
      const skip = st.current.items.length
      const r = await fetchRef.current(skip, pageSize)
      const items = [...st.current.items, ...r.items]
      const next = { items, total: r.total ?? items.length, has: r.has_more ?? r.items.length === pageSize, loading: false, loaded: true }
      cache.set(key, { at: Date.now(), s: next })
      if (keyRef.current === key) {
        st.current = { key, ...next }
        setStore({ key, ...next })
      }
    } catch {
      if (keyRef.current === key) setStore({ key, ...st.current, loading: false, loaded: true, has: false })
    }
    if (busy.current === key) busy.current = null
  }, [key, pageSize])

  useEffect(() => {
    if (!freshOf(key)) more()
    else setStore({ key, ...freshOf(key) })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return { ...cur, more }
}

/**
 * Windowed grid: only the rows near the viewport are in the DOM, so a
 * library of thousands of items stays light. Row height is fixed (in rem).
 */
export const Grid = ({ id, items, cols, rowRem, render, more, has, loading, focusIndex }) => {
  const ref = useRef(null)
  // First paint already includes the row that held focus last time (Back)
  const [range, setRange] = useState(() => {
    const saved = getSavedFid()
    const si = saved && saved.startsWith(id + ':') ? parseInt(saved.split(':')[1], 10) : focusIndex
    const row = si >= 0 ? Math.floor(si / cols) : 0
    return [Math.max(0, row - 3), row + 8]
  })
  const rows = Math.ceil(items.length / cols)
  const rowsRef = useRef(rows)
  rowsRef.current = rows

  const compute = useCallback(() => {
    const el = ref.current
    const main = el && el.closest('[data-vscroll]')
    if (!el || !main) return
    const rh = rowRem * remPx()
    const off = main.getBoundingClientRect().top - el.getBoundingClientRect().top
    const first = Math.max(0, Math.floor(off / rh) - 2)
    const last = Math.min(rowsRef.current, Math.ceil((off + main.clientHeight) / rh) + 2)
    setRange((r) => (r[0] === first && r[1] === last ? r : [first, last]))
    if (last >= rowsRef.current - 3 && more) more()
  }, [rowRem, more])

  // Restore: jump the window to the row that held focus before leaving
  useLayoutEffect(() => {
    const saved = getSavedFid()
    const el = ref.current
    const main = el && el.closest('[data-vscroll]')
    const savedIdx = saved && saved.startsWith(id + ':') ? parseInt(saved.split(':')[1], 10) : focusIndex
    if (savedIdx >= 0 && main && rows) {
      const row = Math.floor(savedIdx / cols)
      const apply = () => {
        const rh = rowRem * remPx()
        main.scrollTop = Math.max(0, el.offsetTop + row * rh - main.clientHeight * 0.35)
      }
      apply()
      const raf = requestAnimationFrame(apply)
      return () => cancelAnimationFrame(raf)
    }
    compute()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows > 0])

  useEffect(() => {
    const main = ref.current && ref.current.closest('[data-vscroll]')
    if (!main) return
    let raf = 0
    const on = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(compute)
    }
    main.addEventListener('scroll', on, { passive: true })
    on()
    return () => {
      main.removeEventListener('scroll', on)
      cancelAnimationFrame(raf)
    }
  }, [compute, rows])

  useEffect(() => {
    compute()
  }, [items.length, compute])

  const [a, b] = range
  const start = Math.min(a, rows) * cols
  const end = Math.min(b, rows) * cols
  const rh = rowRem
  return (
    <div ref={ref}>
      <div
        className={`tv-grid c${cols}`}
        style={{
          gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
          gridAutoRows: `${rh - 0.0}rem`,
          paddingTop: `calc(0.9rem + ${Math.min(a, rows) * rh}rem)`,
          paddingBottom: `${Math.max(0, rows - Math.min(b, rows)) * rh}rem`,
          boxSizing: 'content-box',
        }}
      >
        {items.slice(start, end).map((it, i) => render(it, start + i))}
      </div>
      {loading ? <div className="tv-loading">Loading...</div> : null}
      {!loading && !items.length && !has ? <div className="tv-empty">Nothing here yet</div> : null}
    </div>
  )
}

export const BackBtn = ({ onClick, label = 'Back' }) => (
  <Item fid="back" onClick={onClick} className="tv-back">
    <span style={{ fontSize: '1.2rem' }}>&#9664;</span> {label}
  </Item>
)

