/*
 * Checkride Ready offline worker (scope /checkride only). Network first for the
 * page, so an online visit always gets today's deploy; the cache answers only
 * when the network doesn't (the ramp, the airport, a dead zone). Build assets
 * are content-hashed, so a cached copy is always the right one for its page.
 * Regulation text (eCFR) is never cached here: offline, the "Read" box says so.
 */
const CACHE = 'checkride-v1'
const MAX_ASSETS = 160
const PAGE = '/checkride'

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))

async function trim(cache) {
  const keys = await cache.keys()
  for (const k of keys.slice(0, Math.max(0, keys.length - MAX_ASSETS))) if (new URL(k.url).pathname !== PAGE) await cache.delete(k)
}

self.addEventListener('fetch', (e) => {
  const req = e.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== self.location.origin) return
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(PAGE, copy)) }
          return res
        })
        .catch(() => caches.match(PAGE).then((hit) => hit || Response.error())),
    )
    return
  }
  if (url.pathname.startsWith('/_next/static/')) {
    e.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy).then(() => trim(c))) }
        return res
      })),
    )
  }
})
