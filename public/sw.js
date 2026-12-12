/* Service Worker for NUTECH Indoor Navigation - Enhanced for offline data */

const CACHE_NAME = 'nutech-nav-v2'
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/favicon.svg',
  '/pwa-192x192.png',
  '/pwa-512x512.png'
]

const DATA_ASSETS = [
  '/src/data/floors.json',
  '/src/data/rooms.json',
  '/src/data/navigationGraph.json'
]

const ALL_ASSETS = [...STATIC_ASSETS, ...DATA_ASSETS]

// Install - cache static assets and data
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(ALL_ASSETS.map(url => new Request(url, { cache: 'reload' })))
    }).then(() => self.skipWaiting())
  )
})

// Activate - clean old caches
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames
          .filter((name) => name !== CACHE_NAME)
          .map((name) => caches.delete(name))
      )
    }).then(() => self.clients.claim())
  )
})

// Fetch - network first for HTML, cache first for assets and data
self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)

  // Skip non-GET requests
  if (request.method !== 'GET') return

  // Skip external requests
  if (url.origin !== location.origin) return

  // HTML - network first
  if (request.headers.get('accept')?.includes('text/html')) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const clone = response.clone()
            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone))
          }
          return response
        })
        .catch(() => caches.match(request))
    )
    return
  }

  // Data files (JSON) - cache first, then network
  if (url.pathname.endsWith('.json')) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached

        return fetch(request).then((response) => {
          if (!response.ok) return response

          const clone = response.clone()
          caches.open(CACHE_NAME).then((cache) => cache.put(request, clone))
          return response
        })
      })
    )
    return
  }

  // Other assets - cache first
  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached

      return fetch(request).then((response) => {
        if (!response.ok) return response

        const clone = response.clone()
        caches.open(CACHE_NAME).then((cache) => cache.put(request, clone))
        return response
      })
    })
  )
})

// Message handling
self.addEventListener('message', (event) => {
  if (event.data === 'skipWaiting') {
    self.skipWaiting()
  }

  // Allow manual cache refresh
  if (event.data === 'refreshCache') {
    event.waitUntil(
      caches.open(CACHE_NAME).then(async (cache) => {
        await cache.addAll(ALL_ASSETS.map(url => new Request(url, { cache: 'reload' })))
      })
    )
  }
})