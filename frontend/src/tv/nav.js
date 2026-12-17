// Spatial (arrow key) navigation for the TV UI.
// Every focusable element carries data-tv; ids for focus memory are data-fid.
import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'

// Focus remembered per history entry, so Back lands where the user left.
const memory = new Map()
export const nav = { fromTab: false, locKey: 'default', goalX: null, lastEl: null }

export const getSavedFid = () => memory.get(nav.locKey)

const visible = (el) => {
  const r = el.getBoundingClientRect()
  return r.width > 0 && r.height > 0
}

const rectOf = (el) => el.getBoundingClientRect()

// Pick the best candidate in a direction. Primary axis distance plus a
// penalty for cross-axis offset; elements that do not overlap on the cross
// axis are strongly de-prioritised so rows/columns feel predictable.
export const pick = (cur, dir, all, refX) => {
  const r = rectOf(cur)
  const cx = refX != null && (dir === 'up' || dir === 'down') ? refX : (r.left + r.right) / 2
  const cy = (r.top + r.bottom) / 2
  let best = null
  let bestScore = Infinity
  for (const el of all) {
    if (el === cur || el.hasAttribute('data-tv-off')) continue
    const c = rectOf(el)
    if (c.width === 0 || c.height === 0) continue
    const ex = (c.left + c.right) / 2
    const ey = (c.top + c.bottom) / 2
    let primary
    let cross
    let overlap
    if (dir === 'right' || dir === 'left') {
      if (dir === 'right' ? ex <= cx + 1 : ex >= cx - 1) continue
      primary = dir === 'right' ? Math.max(0, c.left - r.right) + (ex - cx) * 0.1 : Math.max(0, r.left - c.right) + (cx - ex) * 0.1
      cross = Math.max(0, c.top - cy, cy - c.bottom) + Math.abs(ey - cy) * 0.1
      overlap = c.top < r.bottom && c.bottom > r.top
    } else {
      if (dir === 'down' ? ey <= cy + 1 : ey >= cy - 1) continue
      primary = dir === 'down' ? Math.max(0, c.top - r.bottom) + (ey - cy) * 0.1 : Math.max(0, r.top - c.bottom) + (cy - ey) * 0.1
      cross = Math.max(0, c.left - cx, cx - c.right) + Math.abs(ex - cx) * 0.1
      overlap = c.left < r.right && c.right > r.left
    }
    const score = primary + cross * 2 + (overlap ? 0 : 4000)
    if (score < bestScore) {
      bestScore = score
      best = el
    }
  }
  return best
}

const scrollParent = (el, sel) => el.closest(sel)

// Keep the focused element on screen: rows scroll horizontally, the page
// scrolls vertically. Instant scrolling (smooth scrolling is janky on TVs).
export const reveal = (el) => {
  const h = scrollParent(el, '[data-hscroll]')
  if (h) {
    const hr = h.getBoundingClientRect()
    const r = el.getBoundingClientRect()
    const pad = hr.width * 0.08
    if (r.left < hr.left + pad) h.scrollLeft -= hr.left + pad - r.left
    else if (r.right > hr.right - pad) h.scrollLeft += r.right - (hr.right - pad)
  }
  const v = scrollParent(el, '[data-vscroll]')
  if (v) {
    const vr = v.getBoundingClientRect()
    const r = el.getBoundingClientRect()
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 24
    const m = rem * 3.2
    if (r.top < vr.top + m) v.scrollTop -= vr.top + m - r.top
    else if (r.bottom > vr.bottom - m) v.scrollTop += r.bottom - (vr.bottom - m)
  }
}

export const focusEl = (el) => {
  if (!el) return false
  try {
    el.focus({ preventScroll: true })
  } catch {
    el.focus()
  }
  reveal(el)
  return document.activeElement === el
}

const isTyping = (t) => t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')

const DIRS = { 37: 'left', 38: 'up', 39: 'right', 40: 'down', ArrowLeft: 'left', ArrowUp: 'up', ArrowRight: 'right', ArrowDown: 'down' }

export const BACK_KEYS = new Set([461, 10009, 27])

// One global key handler: arrows move focus, OK clicks, Back/Escape pops.
export const useTvKeys = (onBack) => {
  const backRef = useRef(onBack)
  backRef.current = onBack
  useEffect(() => {
    const onKey = (e) => {
      if (document.body.dataset.tvLock) return
      const t = e.target
      const dir = DIRS[e.keyCode] || DIRS[e.key]
      if (dir) {
        if (isTyping(t) && (dir === 'left' || dir === 'right')) {
          // Caret movement inside the text, leave the field only at its edge
          const atStart = t.selectionStart === 0 && t.selectionEnd === 0
          const atEnd = t.selectionStart === t.value.length
          if (dir === 'left' ? !atStart : !atEnd) return
        }
        const all = Array.from(document.querySelectorAll('[data-tv]'))
        const cur = t && t.hasAttribute && t.hasAttribute('data-tv') ? t : null
        e.preventDefault()
        if (!cur) {
          const first = all.find(visible)
          focusEl(first)
          return
        }
        const vertical = dir === 'up' || dir === 'down'
        if (nav.lastEl !== cur) nav.goalX = null // focus moved by something else (pointer, restore)
        let refX = null
        if (vertical) {
          const r = cur.getBoundingClientRect()
          // Wide controls (search field, queue rows): aim at their left edge; otherwise keep the column we came from
          if (nav.goalX == null) nav.goalX = r.width > window.innerWidth * 0.5 ? r.left + 24 : (r.left + r.right) / 2
          refX = nav.goalX
        } else nav.goalX = null
        const next = pick(cur, dir, all, refX)
        if (next) {
          focusEl(next)
          nav.lastEl = next
        }
        return
      }
      if (e.keyCode === 13 || e.key === 'Enter') {
        if (isTyping(t)) return // the input handles it (submit / on-screen keyboard)
        if (t && t.hasAttribute && t.hasAttribute('data-tv')) {
          e.preventDefault()
          t.click()
        }
        return
      }
      if (BACK_KEYS.has(e.keyCode)) {
        e.preventDefault()
        backRef.current && backRef.current()
      }
    }
    window.addEventListener('keydown', onKey, true)
    const onFocusIn = (e) => {
      const el = e.target
      if (el && el.getAttribute && el.getAttribute('data-fid')) memory.set(nav.locKey, el.getAttribute('data-fid'))
    }
    document.addEventListener('focusin', onFocusIn)
    return () => {
      window.removeEventListener('keydown', onKey, true)
      document.removeEventListener('focusin', onFocusIn)
    }
  }, [])
}

export const useLocKey = () => {
  const loc = useLocation()
  nav.locKey = loc.key
  return loc
}

// Put focus on something sensible once a screen has its content:
// the remembered element, else [data-tv-default], else the first item.
export const useAutofocus = (ready, deps = []) => {
  const done = useRef(false)
  useEffect(() => {
    done.current = false
  }, [])
  useEffect(() => {
    if (!ready || done.current) return
    const root = document.querySelector('.tv-root')
    if (!root) return
    const active = document.activeElement
    if (active && active.hasAttribute && active.hasAttribute('data-tv') && root.contains(active) && active !== document.body) {
      done.current = true
      return
    }
    let raf = 0
    let tries = 0
    const attempt = () => {
      let el = null
      const saved = nav.fromTab ? null : getSavedFid()
      if (nav.fromTab) {
        el = root.querySelector('[data-tab-active]')
        if (el) nav.fromTab = false
      } else if (saved) {
        el = root.querySelector(`[data-fid="${CSS.escape(saved)}"]`)
        // Remembered item may still be rendering (windowed lists): wait a little
        if (!el && ++tries < 30) {
          raf = requestAnimationFrame(attempt)
          return
        }
      }
      done.current = true
      if (!el) el = root.querySelector('[data-tv-default]')
      if (!el) el = Array.from(root.querySelectorAll('[data-vscroll] [data-tv]')).find(visible)
      if (!el) el = Array.from(root.querySelectorAll('[data-tv]')).find(visible)
      focusEl(el)
    }
    raf = requestAnimationFrame(attempt)
    return () => cancelAnimationFrame(raf)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, ...deps])
}
