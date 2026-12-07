/*
 * Checkride Ready offline worker (scope /checkride only).
 *
 * - Install: fetch the page and every build asset it names, and store them
 *   together — so the first visit is enough to work offline, and a stored page
 *   always has the assets from its own deploy (they are content-hashed and
 *   carry the deploy id).
 * - The page: network first, but on one bar of signal the stored copy answers
 *   after 3.5 s and the network refreshes it in the background.
 * - Build assets: stored copy first, else the network (and stored).
 * Regulation text (eCFR) is never cached here: offline, the "Read" box says so.
 */
const CACHE = 'checkride-v1'
const MAX_ASSETS = 160
const PAGE = '/checkride'
const SLOW_MS = 3500

async function precache() {
  try {
    const res = await fetch(PAGE, { cache: 'no-store' })
    if (!res.ok) return
    const html = await res.clone().text()
    const cache = await caches.open(CACHE)
    await cache.put(PAGE, res)
    const urls = Array.from(new Set(html.match(/\/_next\/static\/[^"'\s)<>\\]+/g) || []))
    await Promise.all(urls.map((u) => cache.add(u.replace(/&amp;/g, '&')).catch(() => {})))
  } catch (e) { /* offline at install: the next visit fills it */ }
}

async function trim(cache) {
  const keys = await cache.keys()
  for (const k of keys.slice(0, Math.max(0, keys.length - MAX_ASSETS))) if (new URL(k.url).pathname !== PAGE) await cache.delete(k)
}

self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(precache()) })
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))

self.addEventListener('fetch', (e) => {
  const req = e.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== self.location.origin) return

  if (req.mode === 'navigate') {
    const network = fetch(req).then(async (res) => {
      if (res.ok) { const cache = await caches.open(CACHE); await cache.put(PAGE, res.clone()) }
      return res
    })
    e.waitUntil(network.catch(() => {}))
    e.respondWith((async () => {
      const cached = await caches.match(PAGE)
      if (!cached) return network.catch(() => Response.error())
      // Race the network against a short timer only when there is something to fall back on.
      const slow = new Promise((resolve) => setTimeout(() => resolve(null), SLOW_MS))
      const first = await Promise.race([network.catch(() => null), slow])
      return first || cached
    })())
    return
  }

  if (url.pathname.startsWith('/_next/static/')) {
    e.respondWith((async () => {
      const hit = await caches.match(req)
      if (hit) return hit
      const res = await fetch(req)
      if (res.ok) {
        const copy = res.clone()
        e.waitUntil(caches.open(CACHE).then((c) => c.put(req, copy).then(() => trim(c))))
      }
      return res
    })())
  }
})
