import { useEffect, useState } from 'react'

/**
 * Tracks whether the user is driving the app with a keyboard / TV remote or
 * with a mouse / touch screen. TV-style focus highlights and the "use arrow
 * keys" hints are only shown in keyboard mode, so desktop and phone users
 * don't see a permanently "selected" first item.
 *
 * The mode is mirrored on <html data-input="keyboard|pointer"> for CSS.
 */
const NAV_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab', 'Enter', 'Escape'])

let mode = 'pointer'
const listeners = new Set()

const setMode = (next) => {
  if (next === mode) return
  mode = next
  document.documentElement.dataset.input = next
  listeners.forEach((fn) => fn(next))
}

if (typeof window !== 'undefined') {
  document.documentElement.dataset.input = mode
  window.addEventListener(
    'keydown',
    (e) => {
      // Typing in a text field is not "remote" navigation
      const t = e.target
      const typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)
      if (NAV_KEYS.has(e.key) && !(typing && e.key !== 'ArrowDown' && e.key !== 'Tab')) setMode('keyboard')
    },
    true,
  )
  const toPointer = () => setMode('pointer')
  window.addEventListener('pointerdown', toPointer, true)
  window.addEventListener('wheel', toPointer, { capture: true, passive: true })
  window.addEventListener('touchstart', toPointer, { capture: true, passive: true })
}

export const getInputMode = () => mode

export const useInputMode = () => {
  const [m, setM] = useState(mode)
  useEffect(() => {
    listeners.add(setM)
    return () => listeners.delete(setM)
  }, [])
  return m
}
