// Tiny IndexedDB wrapper for offline downloads.
// Stores:
//   items  : track metadata (+ size, savedAt), key = track id
//   media  : the audio/video Blob,              key = track id
//   thumbs : the artwork Blob,                   key = track id
const DB_NAME = 'xandfy-offline'
const VERSION = 1

let dbPromise = null
const open = () => {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, VERSION)
      req.onupgradeneeded = () => {
        const db = req.result
        for (const s of ['items', 'media', 'thumbs']) if (!db.objectStoreNames.contains(s)) db.createObjectStore(s)
      }
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error)
    })
  }
  return dbPromise
}

const tx = async (stores, mode, fn) => {
  const db = await open()
  return new Promise((resolve, reject) => {
    const t = db.transaction(stores, mode)
    let out
    Promise.resolve(fn(...stores.map((s) => t.objectStore(s)))).then((v) => (out = v))
    t.oncomplete = () => resolve(out)
    t.onerror = () => reject(t.error)
    t.onabort = () => reject(t.error || new Error('aborted'))
  })
}

const req2p = (r) => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error) })

// Large media goes to the Cache API when available (HTTPS): it is streamed to
// disk instead of being held in memory. Over plain HTTP the Cache API does not
// exist, so the file is stored as a Blob in IndexedDB.
export const MEDIA_CACHE = 'xandfy-media-v1'
export const mediaKey = (id) => `/__offline-media/${id}`
export const hasCacheApi = () => typeof window !== 'undefined' && 'caches' in window

export const putDownload = (item, mediaBlob, thumbBlob) =>
  tx(['items', 'media', 'thumbs'], 'readwrite', (items, media, thumbs) => {
    items.put(item, item.id)
    if (mediaBlob) media.put(mediaBlob, item.id)
    if (thumbBlob) thumbs.put(thumbBlob, item.id)
  })

export const listDownloads = () => tx(['items'], 'readonly', (items) => req2p(items.getAll()))
export const getMedia = async (id) => {
  if (hasCacheApi()) {
    const res = await (await caches.open(MEDIA_CACHE)).match(mediaKey(id))
    if (res) return res.blob()
  }
  return tx(['media'], 'readonly', (m) => req2p(m.get(id)))
}
export const getThumb = (id) => tx(['thumbs'], 'readonly', (t) => req2p(t.get(id)))

export const removeDownload = async (id) => {
  if (hasCacheApi()) await (await caches.open(MEDIA_CACHE)).delete(mediaKey(id))
  return tx(['items', 'media', 'thumbs'], 'readwrite', (items, media, thumbs) => {
    items.delete(id)
    media.delete(id)
    thumbs.delete(id)
  })
}

export const storageInfo = async () => {
  if (!navigator.storage?.estimate) return null
  const { usage, quota } = await navigator.storage.estimate()
  const persisted = navigator.storage.persisted ? await navigator.storage.persisted() : false
  return { usage, quota, persisted }
}

export const requestPersistence = async () => {
  try {
    if (navigator.storage?.persist && !(await navigator.storage.persisted())) await navigator.storage.persist()
  } catch {
    /* not supported */
  }
}
