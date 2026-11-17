// Offline mode (service worker) only works on the HTTPS address.
// When Xandfy is opened on the plain http://<host>:8548 address:
//  - if the HTTPS address is reachable and trusted (its certificate is
//    accepted), move there automatically, carrying the login token in the
//    URL hash (never sent to the server);
//  - otherwise remember that, so the UI can explain the one-time setup.
export const HTTPS_PORT = '8549'
export const secureUrl = (path = window.location.pathname + window.location.search) =>
  `https://${window.location.hostname}:${HTTPS_PORT}${path}`

export const offlineState = { checked: false, httpsTrusted: null }

export const adoptTokenFromHash = () => {
  const m = window.location.hash.match(/[#&]xt=([^&]+)/)
  if (!m) return
  try {
    localStorage.setItem('token', decodeURIComponent(m[1]))
  } catch {
    /* ignore */
  }
  history.replaceState(null, '', window.location.pathname + window.location.search)
}

export const upgradeToHttps = async () => {
  if (window.location.protocol === 'https:' || window.location.port !== '8548') {
    offlineState.checked = true
    return
  }
  try {
    const ctrl = new AbortController()
    const t = setTimeout(() => ctrl.abort(), 3000)
    const res = await fetch(`https://${window.location.hostname}:${HTTPS_PORT}/api/health`, { signal: ctrl.signal, cache: 'no-store' })
    clearTimeout(t)
    if (res.ok) {
      offlineState.httpsTrusted = true
      const token = localStorage.getItem('token')
      window.location.replace(secureUrl() + (token ? `#xt=${encodeURIComponent(token)}` : ''))
      return
    }
  } catch {
    /* certificate not trusted yet, or HTTPS unreachable */
  }
  offlineState.httpsTrusted = false
  offlineState.checked = true
  window.dispatchEvent(new Event('xandfy-offline-check'))
}
