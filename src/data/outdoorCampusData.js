/**
 * NUTECH Outdoor Campus Graph & Dijkstra Shortest Path
 * Coordinates are illustrative NUTECH Islamabad campus points and can be
 * updated with on-site GPS measurements or replaced by a C++/MySQL API.
 */

export const CAMPUS_CENTER = { lat: 33.6498, lng: 73.1552 }

export const OUTDOOR_LOCATIONS = [
  { id: 'OUT-1', name: 'Main Gate', type: 'Gate', lat: 33.6484, lng: 73.1544 },
  { id: 'OUT-2', name: 'Academic Block (Floors 1–8)', type: 'Academic', lat: 33.6499, lng: 73.1551 },
  { id: 'OUT-3', name: 'Admin Block', type: 'Admin', lat: 33.6494, lng: 73.1542 },
  { id: 'OUT-4', name: 'Central Library', type: 'Library', lat: 33.6503, lng: 73.1559 },
  { id: 'OUT-5', name: 'Cafeteria & Student Center', type: 'Dining', lat: 33.6495, lng: 73.1563 },
  { id: 'OUT-6', name: 'Sports Ground', type: 'Sports', lat: 33.6509, lng: 73.1546 },
  { id: 'OUT-7', name: 'Student Hostel', type: 'Hostel', lat: 33.6512, lng: 73.1561 },
  { id: 'OUT-8', name: 'Parking Area', type: 'Parking', lat: 33.6488, lng: 73.1555 },
]

// Undirected walking pathways with distances in metres
export const OUTDOOR_EDGES = [
  ['OUT-1', 'OUT-8', 110],
  ['OUT-1', 'OUT-3', 115],
  ['OUT-8', 'OUT-2', 130],
  ['OUT-8', 'OUT-5', 105],
  ['OUT-3', 'OUT-2', 95],
  ['OUT-2', 'OUT-4', 85],
  ['OUT-2', 'OUT-5', 115],
  ['OUT-2', 'OUT-6', 120],
  ['OUT-4', 'OUT-5', 90],
  ['OUT-4', 'OUT-7', 105],
  ['OUT-6', 'OUT-7', 145],
]

const LOC_MAP = new Map(OUTDOOR_LOCATIONS.map(l => [l.id, l]))
const ADJ = new Map()
for (const loc of OUTDOOR_LOCATIONS) ADJ.set(loc.id, [])
for (const [a, b, dist] of OUTDOOR_EDGES) {
  ADJ.get(a)?.push({ to: b, distance: dist })
  ADJ.get(b)?.push({ to: a, distance: dist })
}

/**
 * Dijkstra shortest path for outdoor campus walking routes
 */
export function findOutdoorShortestPath(startId, endId) {
  if (!LOC_MAP.has(startId) || !LOC_MAP.has(endId)) return null
  if (startId === endId) {
    const node = LOC_MAP.get(startId)
    return {
      pathNodes: [node],
      coordinates: [{ lat: node.lat, lng: node.lng }],
      totalDistanceM: 0,
      walkingTimeMin: 0,
    }
  }

  const dist = new Map([[startId, 0]])
  const prev = new Map()
  const unvisited = new Set(OUTDOOR_LOCATIONS.map(l => l.id))

  while (unvisited.size > 0) {
    let current = null
    let best = Infinity
    for (const id of unvisited) {
      const d = dist.get(id) ?? Infinity
      if (d < best) {
        best = d
        current = id
      }
    }
    if (!current || best === Infinity) break
    if (current === endId) break

    unvisited.delete(current)
    for (const edge of ADJ.get(current) || []) {
      if (!unvisited.has(edge.to)) continue
      const alt = best + edge.distance
      if (alt < (dist.get(edge.to) ?? Infinity)) {
        dist.set(edge.to, alt)
        prev.set(edge.to, current)
      }
    }
  }

  if (!prev.has(endId)) return null
  const pathNodes = []
  let curr = endId
  while (curr) {
    pathNodes.unshift(LOC_MAP.get(curr))
    curr = prev.get(curr)
  }

  const totalDistanceM = dist.get(endId) ?? 0
  const walkingTimeMin = Math.max(1, Math.round((totalDistanceM / 80) * 10) / 10) // ~80 m/min

  return {
    pathNodes,
    coordinates: pathNodes.map(n => ({ lat: n.lat, lng: n.lng })),
    totalDistanceM,
    walkingTimeMin,
  }
}
