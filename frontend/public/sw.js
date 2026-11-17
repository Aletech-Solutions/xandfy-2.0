/* Xandfy service worker: makes the app itself open offline.
 *
 * - On install, caches every file of the current build (listed in
 *   /precache-manifest.json, written by the build) plus the shell files.
 * - Page navigations: network first (3 s), falling back to the cached app.
 * - /assets/*: cache first (file names are content-hashed).
 * - API calls are never cached here; downloaded media lives in the
 *   "xandfy-media-v1" cache / IndexedDB and is managed by the page.
 */
const SHELL = 'xandfy-shell-'
const MEDIA_CACHE = 'xandfy-media-v1'
const CORE = ['/', '/index.html', '/manifest.webmanifest', '/icon-192.png', '/icon-512.png', '/icon-maskable-512.png', '/apple-touch-icon.png', '/favicon.svg']

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const res = await fetch('/precache-manifest.json', { cache: 'no-store' })
      const { version, files } = await res.json()
      const cache = await caches.open(SHELL + version)
      await cache.addAll([...new Set([...CORE, ...files.map((f) => '/' + f)])])
      await self.skipWaiting()
    })(),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const res = await fetch('/precache-manifest.json', { cache: 'no-store' }).catch(() => null)
      const current = res ? SHELL + (await res.json()).version : null
      for (const name of await caches.keys()) {
        if (name.startsWith(SHELL) && current && name !== current) await caches.delete(name)
      }
      await self.clients.claim()
    })(),
  )
})

const fromShell = async (request) => {
  for (const name of await caches.keys()) {
    if (!name.startsWith(SHELL) && name !== MEDIA_CACHE) continue
    const hit = await (await caches.open(name)).match(request, { ignoreSearch: true, ignoreVary: true })
    if (hit) return hit
  }
  return null
}

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== self.location.origin) return // API on :8547 etc.
  if (url.pathname.startsWith('/api/')) return

  if (req.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          const ctrl = new AbortController()
          const timer = setTimeout(() => ctrl.abort(), 3000)
          const res = await fetch(req, { signal: ctrl.signal })
          clearTimeout(timer)
          return res
        } catch {
          return (await fromShell('/index.html')) || Response.error()
        }
      })(),
    )
    return
  }

  if (url.pathname.startsWith('/assets/') || CORE.includes(url.pathname)) {
    event.respondWith(
      (async () => {
        const hit = await fromShell(req)
        if (hit) return hit
        const res = await fetch(req)
        if (res.ok && url.pathname.startsWith('/assets/')) {
          const names = (await caches.keys()).filter((n) => n.startsWith(SHELL))
          if (names.length) (await caches.open(names[names.length - 1])).put(req, res.clone())
        }
        return res
      })(),
    )
  }
})
