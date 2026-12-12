/**
 * NUTECH CampusGraph Engine
 * Faithful JavaScript port of ccp.cpp (Dijkstra + Crowd + Maintenance Block + BFS + DFS + Linked List History)
 * Integrated with exact 2D floor plan coordinates from Building Floor Plans.html
 */

import { EXACT_FLOOR_PLANS } from '../data/exactFloorPlans'

export class CampusGraph {
  constructor() {
    this.nextLocationId = 1
    this.locations = new Map() // id -> { id, name, floor, lat, lng, x, y, anchorX, anchorY, isRoom, roomId, type }
    this.nameToId = new Map()  // name -> id
    this.adj = new Map()       // id -> Array<{ neighbor, distance, crowdLevel, isBlocked, isVertical }>
    this.history = []          // Newest first, matching Linked List push-front in ccp.cpp
    this._coordLookup = this._buildCoordLookup()
  }

  _buildCoordLookup() {
    const map = new Map()
    for (const floor of Object.values(EXACT_FLOOR_PLANS)) {
      if (!floor.available) continue
      for (const room of floor.rooms || []) {
        const cx = room.center?.x ?? room.x ?? 0
        const cy = room.center?.y ?? room.y ?? 0
        const dx = room.door?.x ?? room.doorX ?? cx
        const dy = room.door?.y ?? room.doorY ?? cy
        map.set(room.cppName || room.name, {
          floor: floor.number,
          x: cx,
          y: cy,
          anchorX: dx,
          anchorY: dy,
          isRoom: true,
          roomId: room.id,
          type: room.type,
          displayName: room.roomNumber ? `${room.name}` : room.name,
          roomNumber: room.roomNumber || ''
        })
      }
      for (const [nodeName, node] of Object.entries(floor.corridorNodes || {})) {
        map.set(nodeName, {
          floor: floor.number,
          x: node.x,
          y: node.y,
          anchorX: node.x,
          anchorY: node.y,
          isRoom: false,
          roomId: null,
          type: 'corridor',
          displayName: node.label || nodeName,
          roomNumber: ''
        })
      }
    }
    return map
  }

  // Exact detectFloor logic from ccp.cpp
  detectFloor(name) {
    if (
      name.startsWith('F1') || name.includes('101') ||
      name.includes('102') || name.includes('108') ||
      name.includes('110') || name === 'Innovative Skill'
    ) return 1
    if (
      name.startsWith('F2') || name.includes('20') ||
      name === 'Cafe' || name === 'Stationery'
    ) return 2
    if (
      name.startsWith('F5') || name.includes('50') ||
      name.includes('51') || name === 'Conference Room' ||
      name === 'NUTECH Media Studio'
    ) return 5
    if (name.startsWith('F6') || name.includes('60') || name.includes('61')) return 6
    if (name.startsWith('F7') || name.includes('70') || name === 'Staff Office') return 7
    return 8
  }

  addLocation(name, customFloor = null, customCoords = null) {
    const trimmed = name?.trim()
    if (!trimmed) return -1
    if (this.nameToId.has(trimmed)) return this.nameToId.get(trimmed)

    const id = this.nextLocationId++
    const meta = this._coordLookup.get(trimmed)
    const floor = customFloor ?? meta?.floor ?? this.detectFloor(trimmed)
    const lat = 33.6462 + (floor * 0.00001) + (id * 0.000003)
    const lng = 72.9925 + (id * 0.000004)

    this.locations.set(id, {
      id,
      name: trimmed,
      displayName: meta?.displayName || trimmed,
      roomNumber: meta?.roomNumber || '',
      floor,
      lat,
      lng,
      x: customCoords?.x ?? meta?.x ?? 764,
      y: customCoords?.y ?? meta?.y ?? 420,
      anchorX: customCoords?.x ?? meta?.anchorX ?? 764,
      anchorY: customCoords?.y ?? meta?.anchorY ?? 420,
      isRoom: meta?.isRoom ?? true,
      roomId: meta?.roomId ?? null,
      type: meta?.type ?? 'Room'
    })
    this.nameToId.set(trimmed, id)
    this.adj.set(id, [])
    return id
  }

  addEdge(u, v, w, oneWay = false) {
    if (!this.locations.has(u) || !this.locations.has(v)) return false
    if (u === v || w <= 0) return false

    const uFloor = this.locations.get(u).floor
    const vFloor = this.locations.get(v).floor
    const isVertical = uFloor !== vFloor

    const uEdges = this.adj.get(u)
    const existing = uEdges.find(r => r.neighbor === v)
    if (existing) {
      existing.distance = w
      if (!oneWay) {
        const rev = this.adj.get(v).find(r => r.neighbor === u)
        if (rev) rev.distance = w
      }
      return true
    }

    uEdges.push({ neighbor: v, distance: w, crowdLevel: 0, isBlocked: false, isVertical })
    if (!oneWay) {
      this.adj.get(v).push({ neighbor: u, distance: w, crowdLevel: 0, isBlocked: false, isVertical })
    }
    return true
  }

  addPathByName(uName, vName, w) {
    const u = this.addLocation(uName)
    const v = this.addLocation(vName)
    this.addEdge(u, v, w, false)
  }

  blockRoute(u, v) {
    if (!this.locations.has(u) || !this.locations.has(v)) return false
    let found = false
    for (const r of this.adj.get(u) || []) {
      if (r.neighbor === v) {
        r.isBlocked = true
        found = true
      }
    }
    for (const r of this.adj.get(v) || []) {
      if (r.neighbor === u) {
        r.isBlocked = true
      }
    }
    return found
  }

  unblockRoute(u, v) {
    if (!this.locations.has(u) || !this.locations.has(v)) return false
    let found = false
    for (const r of this.adj.get(u) || []) {
      if (r.neighbor === v) {
        r.isBlocked = false
        if (r.crowdLevel >= 8) r.crowdLevel = 0
        found = true
      }
    }
    for (const r of this.adj.get(v) || []) {
      if (r.neighbor === u) {
        r.isBlocked = false
        if (r.crowdLevel >= 8) r.crowdLevel = 0
      }
    }
    return found
  }

  setCrowdLevel(u, v, level) {
    if (!this.locations.has(u) || !this.locations.has(v)) return { ok: false, autoBlocked: false }
    if (level < 0 || level > 10) return { ok: false, autoBlocked: false }

    let found = false
    for (const r of this.adj.get(u) || []) {
      if (r.neighbor === v) {
        r.crowdLevel = level
        r.isBlocked = level >= 8
        found = true
      }
    }
    for (const r of this.adj.get(v) || []) {
      if (r.neighbor === u) {
        r.crowdLevel = level
        r.isBlocked = level >= 8
      }
    }
    return { ok: found, autoBlocked: found && level >= 8 }
  }

  // Exact effective cost formula from ccp.cpp
  calculateEffectiveCost(distance, crowdLevel) {
    return distance + (distance * crowdLevel / 10.0)
  }

  saveHistory(srcName, destName, totalCost) {
    this.history.unshift({
      srcName,
      destName,
      totalCost,
      timestamp: Date.now()
    })
    if (this.history.length > 50) this.history.pop()
  }

  /**
   * Exact Dijkstra implementation from ccp.cpp (dijkstraWithGoal)
   */
  dijkstraWithGoal(srcName, goalName, recordHistory = true) {
    if (!this.nameToId.has(srcName) || !this.nameToId.has(goalName)) {
      return null
    }

    const src = this.nameToId.get(srcName)
    const goal = this.nameToId.get(goalName)

    if (src === goal) {
      const loc = this.locations.get(src)
      return {
        pathIds: [src],
        pathNodes: [loc],
        totalCost: 0,
        rawDistance: 0,
        floorsInRoute: [loc.floor],
        hasCrowdPenalty: false,
        instructions: [{ floorChange: false, floor: loc.floor, text: `You are already at ${loc.displayName}` }]
      }
    }

    const dist = new Map()
    const rawDist = new Map()
    const parent = new Map()
    // Simple min-heap / priority array (graph has ~100 nodes, super fast)
    const pq = [{ cost: 0.0, id: src }]
    dist.set(src, 0.0)
    rawDist.set(src, 0.0)

    while (pq.length > 0) {
      pq.sort((a, b) => a.cost - b.cost)
      const { cost: d, id: u } = pq.shift()

      if (d > (dist.get(u) ?? Infinity)) continue

      if (u === goal) {
        const pathIds = []
        let curr = goal
        while (curr !== undefined) {
          pathIds.unshift(curr)
          if (curr === src) break
          curr = parent.get(curr)
        }

        const pathNodes = pathIds.map(id => this.locations.get(id))
        const totalCost = dist.get(goal)
        const totalRaw = rawDist.get(goal)
        const floorsInRoute = [...new Set(pathNodes.map(n => n.floor))].sort((a, b) => a - b)

        if (recordHistory) {
          this.saveHistory(srcName, goalName, totalCost)
        }

        return {
          pathIds,
          pathNodes,
          totalCost,
          rawDistance: totalRaw,
          floorsInRoute,
          hasCrowdPenalty: Math.abs(totalCost - totalRaw) > 0.01,
          instructions: this._generateInstructions(pathNodes)
        }
      }

      for (const edge of this.adj.get(u) || []) {
        if (edge.isBlocked) continue
        const weight = this.calculateEffectiveCost(edge.distance, edge.crowdLevel)
        const nextCost = d + weight

        if (!dist.has(edge.neighbor) || nextCost < dist.get(edge.neighbor)) {
          dist.set(edge.neighbor, nextCost)
          rawDist.set(edge.neighbor, (rawDist.get(u) ?? 0) + edge.distance)
          parent.set(edge.neighbor, u)
          pq.push({ cost: nextCost, id: edge.neighbor })
        }
      }
    }

    return null
  }

  _generateInstructions(pathNodes) {
    if (!pathNodes || pathNodes.length < 2) return []
    const instructions = []

    for (let i = 0; i < pathNodes.length - 1; i++) {
      const from = pathNodes[i]
      const to = pathNodes[i + 1]
      const edge = (this.adj.get(from.id) || []).find(e => e.neighbor === to.id)
      const dist = edge?.distance || 0
      const crowd = edge?.crowdLevel || 0

      if (from.floor !== to.floor) {
        const direction = to.floor > from.floor ? 'up' : 'down'
        const floorsDiff = Math.abs(to.floor - from.floor)
        const via = to.name.includes('Stairs') ? 'stairs' : 'lift'
        const side = to.name.includes('Left') ? 'main' : 'east'
        instructions.push({
          floorChange: true,
          direction,
          fromFloor: from.floor,
          targetFloor: to.floor,
          text: `Take the ${side} ${via} ${direction} ${floorsDiff} floor${floorsDiff > 1 ? 's' : ''} to Floor ${to.floor}`,
          distance: dist,
          crowdLevel: crowd
        })
      } else {
        const dx = to.anchorX - from.anchorX
        const dy = to.anchorY - from.anchorY
        let dirText = ''
        if (Math.abs(dx) > 15 || Math.abs(dy) > 15) {
          const angle = (Math.atan2(-dy, dx) * 180 / Math.PI + 360) % 360
          if (angle >= 337.5 || angle < 22.5) dirText = 'east '
          else if (angle < 67.5) dirText = 'northeast '
          else if (angle < 112.5) dirText = 'north '
          else if (angle < 157.5) dirText = 'northwest '
          else if (angle < 202.5) dirText = 'west '
          else if (angle < 247.5) dirText = 'southwest '
          else if (angle < 292.5) dirText = 'south '
          else dirText = 'southeast '
        }

        const targetLabel = to.isRoom ? to.displayName : to.displayName
        const crowdNote = crowd > 0 ? ` · Crowd ${crowd}/10` : ''
        instructions.push({
          floorChange: false,
          floor: to.floor,
          text: `Head ${dirText}to ${targetLabel} (${dist.toFixed(1)}m${crowdNote})`,
          distance: dist,
          crowdLevel: crowd
        })
      }
    }

    const dest = pathNodes[pathNodes.length - 1]
    instructions.push({
      floorChange: false,
      floor: dest.floor,
      isArrival: true,
      text: `Arrive at ${dest.displayName} (Floor ${dest.floor})`
    })

    return instructions
  }

  /**
   * Exact BFS implementation from ccp.cpp (bfsExplore)
   */
  bfsExplore(srcNameOrId, maxHops = 2) {
    const srcId = typeof srcNameOrId === 'number' ? srcNameOrId : this.nameToId.get(srcNameOrId)
    if (!srcId || !this.locations.has(srcId)) return null

    const hops = new Map()
    const queue = [srcId]
    hops.set(srcId, 0)
    const results = []

    while (queue.length > 0) {
      const u = queue.shift()
      const hop = hops.get(u)
      const loc = this.locations.get(u)
      results.push({ ...loc, hop })

      if (hop === maxHops) continue
      for (const route of this.adj.get(u) || []) {
        if (!route.isBlocked && !hops.has(route.neighbor)) {
          hops.set(route.neighbor, hop + 1)
          queue.push(route.neighbor)
        }
      }
    }

    return {
      source: this.locations.get(srcId),
      maxHops,
      reachable: results
    }
  }

  /**
   * Exact DFS connectivity check from ccp.cpp (dfsCheckConnectivity)
   */
  dfsCheckConnectivity(srcNameOrId) {
    const srcId = typeof srcNameOrId === 'number' ? srcNameOrId : this.nameToId.get(srcNameOrId)
    if (!srcId || !this.locations.has(srcId)) return null

    const visited = new Set()
    const dfs = (u) => {
      visited.add(u)
      for (const route of this.adj.get(u) || []) {
        if (!route.isBlocked && !visited.has(route.neighbor)) {
          dfs(route.neighbor)
        }
      }
    }
    dfs(srcId)

    const unreachable = []
    for (const [id, loc] of this.locations.entries()) {
      if (!visited.has(id)) unreachable.push(loc)
    }

    return {
      source: this.locations.get(srcId),
      reachableCount: visited.size,
      totalCount: this.locations.size,
      reachableIds: [...visited],
      unreachable
    }
  }

  getAllEdges() {
    const seen = new Set()
    const edges = []
    for (const [u, list] of this.adj.entries()) {
      for (const edge of list) {
        const key = u < edge.neighbor ? `${u}-${edge.neighbor}` : `${edge.neighbor}-${u}`
        if (seen.has(key)) continue
        seen.add(key)
        edges.push({
          key,
          u,
          v: edge.neighbor,
          from: this.locations.get(u),
          to: this.locations.get(edge.neighbor),
          distance: edge.distance,
          crowdLevel: edge.crowdLevel,
          isBlocked: edge.isBlocked,
          isVertical: edge.isVertical
        })
      }
    }
    return edges
  }

  clearGraph() {
    this.locations.clear()
    this.nameToId.clear()
    this.adj.clear()
    this.nextLocationId = 1
    this.history = []
  }

  // Exact dataset from ccp.cpp loadNutechData()
  loadNutechData() {
    this.clearGraph()

    // FIRST FLOOR
    this.addPathByName('F1 Right Stairs', 'F1 Pt1', 1.0)
    this.addPathByName('F1 Right Lift', 'F1 Pt1', 1.0)
    this.addPathByName('F1 Pt1', 'F1 Pt2', 2.0)
    this.addPathByName('F1 Pt2', 'F1 Rest Room', 1.0)
    this.addPathByName('F1 Pt2', 'F1 Pt3', 3.0)
    this.addPathByName('F1 Pt3', 'Room 102', 1.0)
    this.addPathByName('F1 Pt3', 'Room 108', 1.0)
    this.addPathByName('F1 Pt3', 'F1 Pt4', 4.0)
    this.addPathByName('F1 Pt4', 'Room 101', 1.0)
    this.addPathByName('F1 Pt4', 'Room 110', 1.0)
    this.addPathByName('F1 Pt4', 'F1 Pt5', 5.0)
    this.addPathByName('F1 Pt5', 'F1 Left Stairs', 1.0)
    this.addPathByName('F1 Pt5', 'F1 Left Lift', 1.0)
    this.addPathByName('F1 Pt5', 'F1 Pt6', 6.0)
    this.addPathByName('F1 Pt6', 'Innovative Skill', 1.0)

    // SECOND FLOOR
    this.addPathByName('F2 Entrance', 'F2 Main Junction', 5.6)
    this.addPathByName('F2 Main Junction', 'F2 Left Stairs', 1.0)
    this.addPathByName('F2 Main Junction', 'F2 Left Lift', 1.0)
    this.addPathByName('F2 Main Junction', 'Cafe', 2.0)
    this.addPathByName('F2 Main Junction', 'Stationery', 4.0)
    this.addPathByName('F2 Main Junction', 'F2 Node A', 4.5)
    this.addPathByName('F2 Node A', 'Room 201', 1.0)
    this.addPathByName('F2 Node A', 'Room 203', 1.0)
    this.addPathByName('Room 201', 'Room 203', 2.0)
    this.addPathByName('F2 Node A', 'F2 Node B', 6.12)
    this.addPathByName('F2 Node B', 'Room 202', 1.0)
    this.addPathByName('F2 Node B', 'Room 204', 1.0)
    this.addPathByName('Room 202', 'Room 204', 2.0)
    this.addPathByName('F2 Node B', 'F2 East Junction', 6.5)
    this.addPathByName('F2 East Junction', 'F2 Right Stairs', 1.0)
    this.addPathByName('F2 East Junction', 'F2 Right Lift', 1.0)
    this.addPathByName('F2 East Junction', 'F2 Rest Room', 5.7)

    // FIFTH FLOOR
    this.addPathByName('F5 Right Stairs', 'F5 Pt1', 1.0)
    this.addPathByName('F5 Right Lift', 'F5 Pt1', 1.0)
    this.addPathByName('F5 Pt1', 'F5 Pt2', 2.0)
    this.addPathByName('F5 Pt2', 'F5 Rest Room', 1.0)
    this.addPathByName('F5 Pt2', 'F5 Pt3', 3.0)
    this.addPathByName('F5 Pt3', 'Room 502-B', 1.0)
    this.addPathByName('F5 Pt3', 'Room 504', 1.0)
    this.addPathByName('F5 Pt3', 'F5 Pt4', 4.0)
    this.addPathByName('F5 Pt4', 'Room 501', 1.0)
    this.addPathByName('F5 Pt4', 'Room 502', 1.0)
    this.addPathByName('F5 Pt4', 'Room 503', 1.0)
    this.addPathByName('F5 Pt4', 'F5 Pt5', 5.0)
    this.addPathByName('F5 Pt5', 'F5 Left Stairs', 1.0)
    this.addPathByName('F5 Pt5', 'F5 Left Lift', 1.0)
    this.addPathByName('F5 Pt5', '515 Lab', 1.0)
    this.addPathByName('F5 Pt5', 'F5 Pt6', 6.0)
    this.addPathByName('F5 Pt6', 'F5 Faculty Rest Room', 1.0)
    this.addPathByName('F5 Pt6', 'Room 505', 1.0)
    this.addPathByName('F5 Pt6', 'Room 514', 1.0)
    this.addPathByName('F5 Pt5', 'F5 Pt7', 7.0)
    this.addPathByName('F5 Pt7', 'Room 507', 1.0)
    this.addPathByName('F5 Pt7', 'F5 Pt8', 8.0)
    this.addPathByName('F5 Pt8', 'Room 508', 1.0)
    this.addPathByName('F5 Pt8', 'Conference Room', 1.0)
    this.addPathByName('F5 Pt8', 'F5 Pt9', 9.0)
    this.addPathByName('F5 Pt9', 'NUTECH Media Studio', 1.0)

    // SIXTH FLOOR
    this.addPathByName('F6 Right Stairs', 'F6 Pt2', 2.0)
    this.addPathByName('F6 Right Lift', 'F6 Pt2', 2.0)
    this.addPathByName('F6 Pt1', 'F6 Rest Room', 1.0)
    this.addPathByName('F6 Pt1', 'F6 Pt2', 2.0)
    this.addPathByName('F6 Pt2', 'Room 606', 1.0)
    this.addPathByName('F6 Pt2', 'F6 Pt3', 3.0)
    this.addPathByName('F6 Pt3', 'Room 604', 1.0)
    this.addPathByName('F6 Pt3', 'Room 607', 1.0)
    this.addPathByName('F6 Pt3', 'F6 Pt4', 4.0)
    this.addPathByName('F6 Pt4', 'Room 603', 1.0)
    this.addPathByName('F6 Pt4', 'Room 608', 1.0)
    this.addPathByName('F6 Pt4', 'F6 Pt5', 5.0)
    this.addPathByName('F6 Pt5', 'Room 602', 1.0)
    this.addPathByName('F6 Pt5', 'F6 Pt6', 6.0)
    this.addPathByName('F6 Pt6', 'Room 610', 1.0)
    this.addPathByName('F6 Pt6', 'F6 Pt7', 7.0)
    this.addPathByName('F6 Pt7', 'Room 615', 1.0)
    this.addPathByName('F6 Pt7', 'F6 Library', 1.0)
    this.addPathByName('F6 Pt7', 'F6 Left Stairs', 1.0)
    this.addPathByName('F6 Pt7', 'F6 Left Lift', 1.0)
    this.addPathByName('F6 Pt7', 'F6 Pt8', 8.0)
    this.addPathByName('F6 Pt8', 'Room 612', 1.0)

    // SEVENTH FLOOR
    this.addPathByName('F7 Right Stairs', 'F7 Pt1', 1.0)
    this.addPathByName('F7 Right Lift', 'F7 Pt1', 1.0)
    this.addPathByName('F7 Pt1', 'F7 Pt2', 2.0)
    this.addPathByName('F7 Pt2', 'F7 Rest Room', 1.0)
    this.addPathByName('F7 Pt2', 'F7 Pt3', 3.0)
    this.addPathByName('F7 Pt3', 'Room 702-B', 1.0)
    this.addPathByName('F7 Pt3', 'Staff Office', 1.0)
    this.addPathByName('F7 Pt3', 'F7 Pt4', 4.0)
    this.addPathByName('F7 Pt4', 'Room 702-A', 1.0)
    this.addPathByName('F7 Pt4', 'Room 704', 1.0)
    this.addPathByName('F7 Pt4', 'F7 Pt5', 5.0)
    this.addPathByName('F7 Pt5', 'Room 701-B', 1.0)
    this.addPathByName('F7 Pt5', 'F7 Pt6', 6.0)
    this.addPathByName('F7 Pt6', 'F7 Left Stairs', 1.0)
    this.addPathByName('F7 Pt6', 'F7 Left Lift', 1.0)
    this.addPathByName('F7 Pt6', 'F7 Pt7', 7.0)
    this.addPathByName('F7 Pt7', 'F7 Library', 1.0)

    // EIGHTH FLOOR
    this.addPathByName('F8 Right Stairs', 'F8 Pt1', 1.0)
    this.addPathByName('F8 Right Lift', 'F8 Pt1', 1.0)
    this.addPathByName('F8 Pt1', 'F8 Pt2', 2.0)
    this.addPathByName('F8 Pt2', 'F8 Rest Room', 1.0)
    this.addPathByName('F8 Pt2', 'F8 Pt3', 3.0)
    this.addPathByName('F8 Pt3', 'Room 802-B', 1.0)
    this.addPathByName('F8 Pt3', 'F8 Pt4', 4.0)
    this.addPathByName('F8 Pt4', 'Room 801-B', 1.0)
    this.addPathByName('F8 Pt4', 'Room 804', 1.0)
    this.addPathByName('F8 Pt4', 'F8 Pt5', 5.0)
    this.addPathByName('F8 Pt5', 'Room 801-A', 1.0)
    this.addPathByName('F8 Pt5', 'F8 Pt6', 6.0)
    this.addPathByName('F8 Pt6', 'Room 808', 1.0)
    this.addPathByName('F8 Pt6', 'F8 Pt7', 7.0)
    this.addPathByName('F8 Pt7', 'Room 809', 1.0)
    this.addPathByName('F8 Pt7', 'F8 Left Stairs', 1.0)
    this.addPathByName('F8 Pt7', 'F8 Left Lift', 1.0)
    this.addPathByName('F8 Pt7', 'F8 Pt8', 8.0)
    this.addPathByName('F8 Pt8', '109 Lab', 1.0)
    this.addPathByName('F8 Pt8', 'F8 Pt9', 9.0)
    this.addPathByName('F8 Pt9', 'NRC Lab', 1.0)
    this.addPathByName('F8 Pt9', 'Physics Lab', 1.0)

    // VERTICAL CONNECTIONS (Lifts & Stairs)
    const liftWeight = 3.0
    const stairWeight = 8.0

    this.addPathByName('F1 Left Lift', 'F2 Left Lift', liftWeight * 1)
    this.addPathByName('F2 Left Lift', 'F5 Left Lift', liftWeight * 3)
    this.addPathByName('F5 Left Lift', 'F6 Left Lift', liftWeight * 1)
    this.addPathByName('F6 Left Lift', 'F7 Left Lift', liftWeight * 1)
    this.addPathByName('F7 Left Lift', 'F8 Left Lift', liftWeight * 1)

    this.addPathByName('F1 Left Stairs', 'F2 Left Stairs', stairWeight * 1)
    this.addPathByName('F2 Left Stairs', 'F5 Left Stairs', stairWeight * 3)
    this.addPathByName('F5 Left Stairs', 'F6 Left Stairs', stairWeight * 1)
    this.addPathByName('F6 Left Stairs', 'F7 Left Stairs', stairWeight * 1)
    this.addPathByName('F7 Left Stairs', 'F8 Left Stairs', stairWeight * 1)

    this.addPathByName('F1 Right Lift', 'F2 Right Lift', liftWeight * 1)
    this.addPathByName('F2 Right Lift', 'F5 Right Lift', liftWeight * 3)
    this.addPathByName('F5 Right Lift', 'F6 Right Lift', liftWeight * 1)
    this.addPathByName('F6 Right Lift', 'F7 Right Lift', liftWeight * 1)
    this.addPathByName('F7 Right Lift', 'F8 Right Lift', liftWeight * 1)

    this.addPathByName('F1 Right Stairs', 'F2 Right Stairs', stairWeight * 1)
    this.addPathByName('F2 Right Stairs', 'F5 Right Stairs', stairWeight * 3)
    this.addPathByName('F5 Right Stairs', 'F6 Right Stairs', stairWeight * 1)
    this.addPathByName('F6 Right Stairs', 'F7 Right Stairs', stairWeight * 1)
    this.addPathByName('F7 Right Stairs', 'F8 Right Stairs', stairWeight * 1)

    return this
  }
}

export const campusGraph = new CampusGraph().loadNutechData()
export default campusGraph
