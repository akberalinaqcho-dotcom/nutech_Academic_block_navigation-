/**
 * Preload data into IndexedDB on app startup
 * Runs once when the app loads (online)
 */

import { preloadAllData, isDataCached } from '../services/offlineLoader'
// Note: preloadData.js is imported by main.jsx but we removed that import
// to prevent side effects during initial bundle load. Data is preloaded
// on demand by offlineLoader when QR/settings need it.

let preloadPromise = null

export async function preloadDataIfNeeded() {
  // Only preload once
  if (preloadPromise) return preloadPromise

  // Check if already cached
  try {
    const cached = await isDataCached()
    if (cached) {
      console.log('[Preload] Data already cached, skipping preload')
      return
    }
  } catch (e) {
    console.warn('[Preload] Cache check failed:', e)
  }

  // Only preload if online
  if (!navigator.onLine) {
    console.log('[Preload] Offline, skipping preload')
    return
  }

  preloadPromise = preloadAllData().then(() => {
    console.log('[Preload] Initial data cached successfully')
    localStorage.setItem('nutech-last-cache-update', new Date().toLocaleString())
  }).catch(err => {
    console.warn('[Preload] Failed to cache initial data:', err)
  })

  return preloadPromise
}

// Auto-run when imported
if (typeof window !== 'undefined') {
  // Run after a short delay to not block initial render
  setTimeout(() => {
    preloadDataIfNeeded()
  }, 1000)
}

export default { preloadDataIfNeeded }