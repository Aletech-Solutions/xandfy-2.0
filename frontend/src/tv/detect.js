// TV mode selection. The TV UI is used when:
//  - the user agent is a smart TV (webOS / Tizen / SmartTV / NetCast ...), or
//  - the URL has ?tv=1 (remembered for the tab session; ?tv=0 turns it off), or
//  - the path is /tv or /tv/...
const TV_UA = /Web0S|webOS|SMART-?TV|SmartTV|NetCast|Tizen|HbbTV|BRAVIA|VIDAA/i
const KEY = 'xandfy-tv'

export const readTvParam = () => {
  try {
    const p = new URLSearchParams(window.location.search).get('tv')
    if (p === '1') sessionStorage.setItem(KEY, '1')
    else if (p === '0') sessionStorage.setItem(KEY, '0')
  } catch {
    /* storage blocked */
  }
}

export const isTvMode = () => {
  try {
    if (sessionStorage.getItem(KEY) === '0') return false
    if (sessionStorage.getItem(KEY) === '1') return true
  } catch {
    /* ignore */
  }
  return TV_UA.test(navigator.userAgent || '')
}

export const isTvPath = (pathname) => pathname === '/tv' || pathname.startsWith('/tv/')

export const forceTvMode = () => {
  try {
    sessionStorage.setItem(KEY, '1')
  } catch {
    /* ignore */
  }
}
