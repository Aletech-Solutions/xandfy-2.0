import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { API_BASE } from '../api/base'
import { listDownloads, putDownload, removeDownload, getMedia, getThumb, requestPersistence, storageInfo, hasCacheApi, MEDIA_CACHE, mediaKey } from '../offline/db'

/**
 * Offline downloads: save tracks/videos into IndexedDB on this device and
 * play them later without a connection.
 *
 *   downloads        { [id]: item }        finished downloads (metadata)
 *   progress         { [id]: 0..100 }      running downloads
 *   download(track)  start (no-op if already saved/running)
 *   remove(id)       delete from the device
 *   cancel(id)       abort a running download
 *   downloadMany(tracks)  save a list (a playlist), 2 at a time, skipping saved ones
 *   cancelMany(tracks)    stop a downloadMany batch (queued + running)
 *   mediaUrl(id)     object URL of the saved file (or null)
 *   thumbUrl(id)     object URL of the saved artwork (or null)
 *   online           navigator.onLine, live
 */
const OfflineContext = createContext(null)
export const useOffline = () => useContext(OfflineContext)

export const OfflineProvider = ({ children }) => {
  const [downloads, setDownloads] = useState({})
  const [progress, setProgress] = useState({})
  const [errors, setErrors] = useState({})
  const [online, setOnline] = useState(navigator.onLine)
  const [storage, setStorage] = useState(null)
  const controllers = useRef({})
  const downloadsRef = useRef({})
  downloadsRef.current = downloads
  const pending = useRef(new Set()) // ids queued by downloadMany, not started yet
  const [queued, setQueued] = useState({})
  const urls = useRef({}) // cached object URLs: { media: {id: url}, thumb: {id: url} }

  const refresh = useCallback(async () => {
    try {
      const items = await listDownloads()
      setDownloads(Object.fromEntries(items.map((i) => [i.id, i])))
      setStorage(await storageInfo())
    } catch (e) {
      console.warn('Offline store unavailable', e)
    }
  }, [])

  useEffect(() => {
    refresh()
    const on = () => setOnline(true)
    const off = () => setOnline(false)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => {
      window.removeEventListener('online', on)
      window.removeEventListener('offline', off)
    }
  }, [refresh])

  const download = useCallback(
    async (track) => {
      if (!track || downloadsRef.current[track.id] || controllers.current[track.id]) return
      const ctrl = new AbortController()
      controllers.current[track.id] = ctrl
      setErrors((e) => ({ ...e, [track.id]: undefined }))
      setProgress((p) => ({ ...p, [track.id]: 0 }))
      await requestPersistence()
      const token = localStorage.getItem('token')
      try {
        const res = await fetch(`${API_BASE}/tracks/${track.id}/stream?token=${token}`, { signal: ctrl.signal })
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        const total = Number(res.headers.get('content-length')) || 0
        const type = res.headers.get('content-type') || (track.media_type === 'video' ? 'video/mp4' : 'audio/mpeg')
        const reader = res.body.getReader()
        let got = 0
        let lastPct = -1
        const tick = (n) => {
          got += n
          if (!total) return
          const pct = Math.floor((got / total) * 100)
          if (pct !== lastPct) {
            lastPct = pct
            setProgress((p) => ({ ...p, [track.id]: pct }))
          }
        }
        let media = null
        if (hasCacheApi()) {
          // Stream straight to disk (no full copy in memory)
          const counted = new ReadableStream({
            async pull(controller) {
              const { done, value } = await reader.read()
              if (done) return controller.close()
              tick(value.length)
              controller.enqueue(value)
            },
            cancel(reason) {
              reader.cancel(reason)
            },
          })
          const headers = { 'content-type': type }
          if (total) headers['content-length'] = String(total)
          const cache = await caches.open(MEDIA_CACHE)
          await cache.put(mediaKey(track.id), new Response(counted, { headers }))
        } else {
          const chunks = []
          for (;;) {
            const { done, value } = await reader.read()
            if (done) break
            chunks.push(value)
            tick(value.length)
          }
          media = new Blob(chunks, { type })
        }
        let thumb = null
        if (track.thumbnail_path) {
          try {
            const t = await fetch(`${API_BASE}/tracks/${track.id}/thumbnail?token=${token}&w=480`, { signal: ctrl.signal })
            if (t.ok) thumb = await t.blob()
          } catch {
            /* artwork is optional */
          }
        }
        const item = {
          id: track.id,
          title: track.title,
          media_type: track.media_type,
          duration: track.duration,
          resolution: track.resolution,
          artist: track.artist ? { id: track.artist.id, name: track.artist.name } : null,
          album: track.album ? { id: track.album.id, title: track.album.title } : null,
          thumbnail_path: thumb ? 'offline' : null,
          size: got,
          mime: type,
          savedAt: Date.now(),
        }
        await putDownload(item, media, thumb)
        setDownloads((d) => ({ ...d, [track.id]: item }))
        setStorage(await storageInfo())
      } catch (e) {
        if (e.name !== 'AbortError' && !ctrl.signal.aborted) {
          console.error('Download failed', e)
          const msg = e.name === 'QuotaExceededError' ? 'Not enough space on this device' : e.message || 'Download failed'
          setErrors((er) => ({ ...er, [track.id]: msg }))
        }
      } finally {
        delete controllers.current[track.id]
        setProgress((p) => {
          const n = { ...p }
          delete n[track.id]
          return n
        })
      }
    },
    [],
  )

  const cancel = useCallback((id) => controllers.current[id]?.abort(), [])

  const unqueue = (ids) => {
    ids.forEach((id) => pending.current.delete(id))
    setQueued((q) => {
      const n = { ...q }
      ids.forEach((id) => delete n[id])
      return n
    })
  }

  const downloadMany = useCallback(
    async (tracks, concurrency = 2) => {
      const todo = []
      const seen = new Set()
      for (const t of tracks || []) {
        if (!t || seen.has(t.id) || downloadsRef.current[t.id] || controllers.current[t.id] || pending.current.has(t.id)) continue
        seen.add(t.id)
        todo.push(t)
      }
      if (!todo.length) return
      todo.forEach((t) => pending.current.add(t.id))
      setQueued((q) => ({ ...q, ...Object.fromEntries(todo.map((t) => [t.id, true])) }))
      let i = 0
      const worker = async () => {
        while (i < todo.length) {
          const t = todo[i++]
          if (!pending.current.has(t.id)) continue // cancelled while queued
          unqueue([t.id])
          await download(t)
        }
      }
      await Promise.all(Array.from({ length: Math.min(concurrency, todo.length) }, worker))
    },
    [download],
  )

  const cancelMany = useCallback((tracks) => {
    const ids = (tracks || []).map((t) => t.id)
    unqueue(ids)
    ids.forEach((id) => controllers.current[id]?.abort())
  }, [])

  const remove = useCallback(async (id) => {
    await removeDownload(id)
    for (const k of ['media', 'thumb']) {
      const u = urls.current[k]?.[id]
      if (u) URL.revokeObjectURL(u)
      if (urls.current[k]) delete urls.current[k][id]
    }
    setDownloads((d) => {
      const n = { ...d }
      delete n[id]
      return n
    })
    setStorage(await storageInfo())
  }, [])

  const objectUrl = async (kind, id, getter) => {
    urls.current[kind] = urls.current[kind] || {}
    if (urls.current[kind][id]) return urls.current[kind][id]
    const blob = await getter(id)
    if (!blob) return null
    const u = URL.createObjectURL(blob)
    urls.current[kind][id] = u
    return u
  }
  const mediaUrl = useCallback((id) => (downloads[id] ? objectUrl('media', id, getMedia) : Promise.resolve(null)), [downloads])
  const thumbUrl = useCallback((id) => (downloads[id] ? objectUrl('thumb', id, getThumb) : Promise.resolve(null)), [downloads])

  return (
    <OfflineContext.Provider value={{ downloads, progress, queued, errors, online, storage, download, downloadMany, cancel, cancelMany, remove, mediaUrl, thumbUrl, refresh }}>
      {children}
    </OfflineContext.Provider>
  )
}
