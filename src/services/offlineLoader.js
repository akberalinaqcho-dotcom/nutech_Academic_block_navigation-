/**
 * Offline Data Loader
 * Loads data from IndexedDB when offline, falls back to network when online
 */

import {
  getCachedFloors,
  getCachedRooms,
  getCachedNavigationGraph,
  getCachedQRLocation,
  getAllCachedQRCodes,
  isDataCached,
  preloadAllData as preloadAllDataDB,
  clearAllData as clearAllDataDB,
  getCacheInfo
} from './indexedDB'

let cachedData = {
  floors: null,
  rooms: null,
  navigationGraph: null,
  qrMap: null,
  loaded: false
}

/**
 * Load all data for offline use
 * Tries IndexedDB first, falls back to network imports
 */
export async function loadOfflineData() {
  if (cachedData.loaded) {
    return cachedData
  }

  // Check if we're online
  const isOnline = navigator.onLine

  if (isOnline) {
    // Online: try to preload/update cache, then load from network imports
    try {
      await preloadAllDataDB()
    } catch (e) {
      console.warn('[OfflineLoader] Preload failed, using cached data:', e)
    }
  }

  // Try to load from IndexedDB (works both online and offline)
  try {
    const [floors, rooms, navGraph, qrMap] = await Promise.all([
      getCachedFloors(),
      getCachedRooms(),
      getCachedNavigationGraph(),
      getAllCachedQRCodes()
    ])

    if (floors?.length && rooms?.length && navGraph) {
      cachedData = {
        floors: floors,
        rooms: rooms,
        navigationGraph: navGraph,
        qrMap: buildQRMap(qrMap),
        loaded: true
      }
      console.log('[OfflineLoader] Data loaded from IndexedDB')
      return cachedData
    }
  } catch (e) {
    console.warn('[OfflineLoader] IndexedDB load failed:', e)
  }

  // Fallback: load from network imports (only works online)
  if (isOnline) {
    try {
      const [floorsModule, roomsModule, navGraphModule] = await Promise.all([
        import('../data/floors.json'),
        import('../data/rooms.json'),
        import('../data/navigationGraph.json')
      ])

      const qrMap = {
        'F1-MAIN-LIFT': 'F1-07',
        'F1-EAST-LIFT': 'F1-08',
        'F2-MAIN-LIFT': 'F2-09',
        'F2-EAST-LIFT': 'F2-10',
        'F2-ENTRANCE': 'F2-01',
        'F5-MAIN-LIFT': 'F5-15',
        'F5-EAST-LIFT': 'F5-16',
        'F5-PRINCIPAL': 'F5-02',
        'F6-MAIN-LIFT': 'F6-12',
        'F6-EAST-LIFT': 'F6-13',
        'F6-LIBRARY': 'F6-07',
        'F7-MAIN-LIFT': 'F7-08',
        'F7-EAST-LIFT': 'F7-09',
        'F8-MAIN-LIFT': 'F8-12',
        'F8-EAST-LIFT': 'F8-13',
        'F8-EMERGENCY': 'F8-02'
      }

      cachedData = {
        floors: floorsModule.default.floors,
        rooms: roomsModule.default.rooms,
        navigationGraph: navGraphModule.default,
        qrMap: qrMap,
        loaded: true
      }
      console.log('[OfflineLoader] Data loaded from network imports')
      return cachedData
    } catch (e) {
      console.error('[OfflineLoader] Network import failed:', e)
    }
  }

  throw new Error('No data available offline. Please connect to internet first.')
}

/**
 * Build QR code lookup map from cached entries
 */
function buildQRMap(qrEntries) {
  const map = {}
  if (qrEntries?.length) {
    for (const entry of qrEntries) {
      map[entry.code] = entry.locationId
    }
  }
  return map
}

/**
 * Get floors data (with fallback)
 */
export async function getFloors() {
  await loadOfflineData()
  return cachedData.floors
}

/**
 * Get rooms data (with fallback)
 */
export async function getRooms() {
  await loadOfflineData()
  return cachedData.rooms
}

/**
 * Get rooms by floor
 */
export async function getRoomsByFloor(floor) {
  await loadOfflineData()
  return cachedData.rooms?.filter(r => r.floor === floor) || []
}

/**
 * Search rooms
 */
export async function searchRooms(query) {
  await loadOfflineData()
  if (!query?.trim()) return cachedData.rooms || []
  const q = query.toLowerCase()
  return (cachedData.rooms || []).filter(room =>
    room.name.toLowerCase().includes(q) ||
    room.roomNumber.toLowerCase().includes(q) ||
    room.type.toLowerCase().includes(q)
  )
}

/**
 * Get navigation graph
 */
export async function getNavigationGraph() {
  await loadOfflineData()
  return cachedData.navigationGraph
}

/**
 * Resolve QR code to location
 */
export async function resolveQRCode(code) {
  await loadOfflineData()

  const normalized = code?.trim().toUpperCase()
  if (!normalized) return null

  // Try cached QR map first
  if (cachedData.qrMap?.[normalized]) {
    const locationId = cachedData.qrMap[normalized]
    return cachedData.rooms?.find(r => r.id === locationId) || null
  }

  // Try direct room ID or room number match
  const directMatch = cachedData.rooms?.find(r =>
    r.id.toUpperCase() === normalized ||
    (r.roomNumber && r.roomNumber.toUpperCase() === normalized)
  )
  if (directMatch) {
    return directMatch
  }

  // Try IndexedDB directly for codes not in memory
  try {
    const entry = await getCachedQRLocation(normalized)
    if (entry) {
      return cachedData.rooms?.find(r => r.id === entry.locationId) || null
    }
  } catch (e) {
    console.warn('[OfflineLoader] QR lookup failed:', e)
  }

  return null
}

/**
 * Check if app has offline data
 */
export async function hasOfflineData() {
  return isDataCached()
}

/**
 * Force reload from network (when coming back online)
 */
export async function refreshFromNetwork() {
  cachedData.loaded = false
  return loadOfflineData()
}

/**
 * Get cache status for UI
 */
export async function getCacheStatus() {
  try {
    const info = await getCacheInfo()
    const cached = await isDataCached()
    return {
      cached,
      floors: info['floors'] || 0,
      rooms: info['rooms'] || 0,
      hasGraph: (info['navigation-graph'] || 0) > 0,
      lastUpdate: localStorage.getItem('nutech-last-cache-update') || null
    }
  } catch (e) {
    return { cached: false, floors: 0, rooms: 0, hasGraph: false, lastUpdate: null }
  }
}

/**
 * Preload all data into IndexedDB and reset in-memory cache
 */
export async function preloadAllData() {
  await preloadAllDataDB()
  cachedData.loaded = false
  localStorage.setItem('nutech-last-cache-update', new Date().toLocaleString())
}

/**
 * Clear all cached data from IndexedDB and memory
 */
export async function clearAllData() {
  await clearAllDataDB()
  cachedData = {
    floors: null,
    rooms: null,
    navigationGraph: null,
    qrMap: null,
    loaded: false
  }
  localStorage.removeItem('nutech-last-cache-update')
}

// Re-export for convenience
export { getCacheInfo, isDataCached } from './indexedDB'

export default {
  loadOfflineData,
  getFloors,
  getRooms,
  getRoomsByFloor,
  searchRooms,
  getNavigationGraph,
  resolveQRCode,
  hasOfflineData,
  refreshFromNetwork,
  getCacheStatus,
  preloadAllData,
  clearAllData
}