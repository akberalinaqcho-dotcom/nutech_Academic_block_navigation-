/**
 * IndexedDB Service for Offline Data Storage
 * Caches floor plans, rooms, navigation graph, and user data
 */

import { openDB } from 'idb'

const DB_NAME = 'nutech-nav-db'
const DB_VERSION = 1

const STORES = {
  FLOORS: 'floors',
  ROOMS: 'rooms',
  NAVIGATION_GRAPH: 'navigation-graph',
  USER_HISTORY: 'user-history',
  QR_CODES: 'qr-codes',
  SETTINGS: 'settings'
}

let dbPromise = null

function getDB() {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        // Floors store
        if (!db.objectStoreNames.contains(STORES.FLOORS)) {
          const floorStore = db.createObjectStore(STORES.FLOORS, { keyPath: 'id' })
          floorStore.createIndex('number', 'number')
          floorStore.createIndex('available', 'available')
        }

        // Rooms store
        if (!db.objectStoreNames.contains(STORES.ROOMS)) {
          const roomStore = db.createObjectStore(STORES.ROOMS, { keyPath: 'id' })
          roomStore.createIndex('floor', 'floor')
          roomStore.createIndex('type', 'type')
          roomStore.createIndex('name', 'name')
          roomStore.createIndex('roomNumber', 'roomNumber')
        }

        // Navigation graph store
        if (!db.objectStoreNames.contains(STORES.NAVIGATION_GRAPH)) {
          db.createObjectStore(STORES.NAVIGATION_GRAPH, { keyPath: 'id' })
        }

        // User history store
        if (!db.objectStoreNames.contains(STORES.USER_HISTORY)) {
          const historyStore = db.createObjectStore(STORES.USER_HISTORY, { keyPath: 'id', autoIncrement: true })
          historyStore.createIndex('timestamp', 'timestamp')
          historyStore.createIndex('type', 'type')
        }

        // QR codes store (for offline QR validation)
        if (!db.objectStoreNames.contains(STORES.QR_CODES)) {
          const qrStore = db.createObjectStore(STORES.QR_CODES, { keyPath: 'code' })
          qrStore.createIndex('locationId', 'locationId')
        }

        // Settings store
        if (!db.objectStoreNames.contains(STORES.SETTINGS)) {
          db.createObjectStore(STORES.SETTINGS, { keyPath: 'key' })
        }
      }
    })
  }
  return dbPromise
}

// ============ FLOORS ============

export async function cacheFloors(floors) {
  const db = await getDB()
  const tx = db.transaction(STORES.FLOORS, 'readwrite')
  for (const floor of floors) {
    await tx.store.put({ ...floor, cachedAt: Date.now() })
  }
  await tx.done
}

export async function getCachedFloors() {
  const db = await getDB()
  return db.getAll(STORES.FLOORS)
}

export async function getCachedFloor(floorId) {
  const db = await getDB()
  return db.get(STORES.FLOORS, floorId)
}

// ============ ROOMS ============

export async function cacheRooms(rooms) {
  const db = await getDB()
  const tx = db.transaction(STORES.ROOMS, 'readwrite')
  for (const room of rooms) {
    await tx.store.put({ ...room, cachedAt: Date.now() })
  }
  await tx.done
}

export async function getCachedRooms() {
  const db = await getDB()
  return db.getAll(STORES.ROOMS)
}

export async function getCachedRoomsByFloor(floor) {
  const db = await getDB()
  return db.getAllFromIndex(STORES.ROOMS, 'floor', floor)
}

export async function searchCachedRooms(query) {
  const db = await getDB()
  const allRooms = await db.getAll(STORES.ROOMS)
  const q = query.toLowerCase()
  return allRooms.filter(room =>
    room.name.toLowerCase().includes(q) ||
    room.roomNumber.toLowerCase().includes(q) ||
    room.type.toLowerCase().includes(q)
  )
}

// ============ NAVIGATION GRAPH ============

export async function cacheNavigationGraph(graph) {
  const db = await getDB()
  const tx = db.transaction(STORES.NAVIGATION_GRAPH, 'readwrite')
  await tx.store.put({ id: 'main', ...graph, cachedAt: Date.now() })
  await tx.done
}

export async function getCachedNavigationGraph() {
  const db = await getDB()
  return db.get(STORES.NAVIGATION_GRAPH, 'main')
}

// ============ USER HISTORY ============

export async function addToHistory(entry) {
  const db = await getDB()
  await db.add(STORES.USER_HISTORY, {
    ...entry,
    timestamp: Date.now()
  })
}

export async function getHistory(limit = 50) {
  const db = await getDB()
  return db.getAllFromIndex(STORES.USER_HISTORY, 'timestamp', null, limit)
}

export async function clearHistory() {
  const db = await getDB()
  await db.clear(STORES.USER_HISTORY)
}

// ============ QR CODES ============

export async function cacheQRCodes(qrMap) {
  const db = await getDB()
  const tx = db.transaction(STORES.QR_CODES, 'readwrite')
  for (const [code, locationId] of Object.entries(qrMap)) {
    await tx.store.put({ code, locationId, cachedAt: Date.now() })
  }
  await tx.done
}

export async function getCachedQRLocation(code) {
  const db = await getDB()
  return db.get(STORES.QR_CODES, code)
}

export async function getAllCachedQRCodes() {
  const db = await getDB()
  return db.getAll(STORES.QR_CODES)
}

// ============ SETTINGS ============

export async function setSetting(key, value) {
  const db = await getDB()
  await db.put(STORES.SETTINGS, { key, value, updatedAt: Date.now() })
}

export async function getSetting(key, defaultValue = null) {
  const db = await getDB()
  const result = await db.get(STORES.SETTINGS, key)
  return result ? result.value : defaultValue
}

// ============ UTILITY ============

export async function clearAllData() {
  const db = await getDB()
  const tx = db.transaction(Object.values(STORES), 'readwrite')
  await Promise.all(Object.values(STORES).map(store => tx.objectStore(store).clear()))
  await tx.done
}

export async function getCacheInfo() {
  const db = await getDB()
  const info = {}
  for (const store of Object.values(STORES)) {
    info[store] = await db.count(store)
  }
  return info
}

export async function isDataCached() {
  const db = await getDB()
  const floorsCount = await db.count(STORES.FLOORS)
  const roomsCount = await db.count(STORES.ROOMS)
  const graphCount = await db.count(STORES.NAVIGATION_GRAPH)
  return floorsCount > 0 && roomsCount > 0 && graphCount > 0
}

// ============ PRELOAD ALL DATA ============

export async function preloadAllData() {
  // Import data files
  const floorsData = await import('../data/floors.json')
  const roomsData = await import('../data/rooms.json')
  const navGraphData = await import('../data/navigationGraph.json')

  // QR code mapping from QRScanner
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

  await Promise.all([
    cacheFloors(floorsData.default.floors),
    cacheRooms(roomsData.default.rooms),
    cacheNavigationGraph(navGraphData.default),
    cacheQRCodes(qrMap)
  ])

  console.log('[IndexedDB] All data preloaded for offline use')
}

export default {
  cacheFloors,
  getCachedFloors,
  getCachedFloor,
  cacheRooms,
  getCachedRooms,
  getCachedRoomsByFloor,
  searchCachedRooms,
  cacheNavigationGraph,
  getCachedNavigationGraph,
  addToHistory,
  getHistory,
  clearHistory,
  cacheQRCodes,
  getCachedQRLocation,
  getAllCachedQRCodes,
  setSetting,
  getSetting,
  clearAllData,
  getCacheInfo,
  isDataCached,
  preloadAllData
}