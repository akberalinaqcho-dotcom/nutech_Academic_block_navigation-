/**
 * A* Shortest Path Algorithm for NUTECH 8-Floor Indoor Navigation
 * Uses exact nodes (nutech_nodes.csv) and directed edges (nutech_edges.csv)
 */

import { GRAPH_NODES, GRAPH_EDGES } from '../data/nutechGraphData'

const NODE_MAP = new Map(GRAPH_NODES.map(n => [n.id, n]))

// Build directed walking adjacency list (corridor, door, stairs)
const WALK_ADJACENCY = new Map()
for (const node of GRAPH_NODES) {
  WALK_ADJACENCY.set(node.id, [])
}
for (const edge of GRAPH_EDGES) {
  if (edge.edge_type === 'neighbour') continue // Neighbour edges cross solid walls; walk via doors/corridors/stairs
  if (!WALK_ADJACENCY.has(edge.from_id)) WALK_ADJACENCY.set(edge.from_id, [])
  WALK_ADJACENCY.get(edge.from_id).push(edge)
}

/**
 * Admissible metric A* heuristic:
 * Euclidean distance in metres within a floor + 12.5 m per floor difference
 */
function heuristic(nodeId, targetId) {
  const a = NODE_MAP.get(nodeId)
  const b = NODE_MAP.get(targetId)
  if (!a || !b) return 0
  const dx = a.x_m - b.x_m
  const dy = a.y_m - b.y_m
  return Math.hypot(dx, dy) + 12.5 * Math.abs(a.floor - b.floor)
}

/**
 * Find shortest path from startId to endId using A*
 */
export function findShortestPath(startId, endId, verticalMode = 'auto') {
  if (!NODE_MAP.has(startId) || !NODE_MAP.has(endId)) return null

  if (startId === endId) {
    const node = NODE_MAP.get(startId)
    return {
      pathNodes: [node],
      segments: [],
      totalDistance: 0,
      floorsInRoute: [node.floor],
      verticalMode,
      instructions: [{
        floorChange: false,
        floor: node.floor,
        distance_m: 0,
        text: `You are already at ${node.name} (Floor ${node.floor})`
      }]
    }
  }

  const openSet = new Set([startId])
  const closedSet = new Set()
  const gScore = new Map([[startId, 0]])
  const fScore = new Map([[startId, heuristic(startId, endId)]])
  const cameFrom = new Map() // nodeId -> { prevId, edge }

  while (openSet.size > 0) {
    let current = null
    let lowestF = Infinity
    for (const id of openSet) {
      const f = fScore.get(id) ?? Infinity
      if (f < lowestF) {
        lowestF = f
        current = id
      }
    }

    if (current === null) break

    if (current === endId) {
      return buildRouteResult(cameFrom, endId, verticalMode)
    }

    openSet.delete(current)
    closedSet.add(current)

    for (const edge of WALK_ADJACENCY.get(current) || []) {
      if (closedSet.has(edge.to_id)) continue
      let stepCost = edge.distance_m
      if (edge.edge_type === 'stairs') {
        const nodeName = (NODE_MAP.get(current)?.name || '').toLowerCase()
        const isMainLift = nodeName.includes('main')
        const isStudentStairs = nodeName.includes('student')
        if (verticalMode === 'lift' && isStudentStairs) stepCost += 1000
        if (verticalMode === 'stairs' && isMainLift) stepCost += 1000
      }
      const tentativeG = (gScore.get(current) ?? Infinity) + stepCost

      if (!openSet.has(edge.to_id)) {
        openSet.add(edge.to_id)
      } else if (tentativeG >= (gScore.get(edge.to_id) ?? Infinity)) {
        continue
      }

      cameFrom.set(edge.to_id, { prevId: current, edge })
      gScore.set(edge.to_id, tentativeG)
      fScore.set(edge.to_id, tentativeG + heuristic(edge.to_id, endId))
    }
  }

  return null
}

function buildRouteResult(cameFrom, endId, verticalMode = 'auto') {
  const pathNodes = []
  const segments = []
  let curr = endId

  while (curr) {
    pathNodes.unshift(NODE_MAP.get(curr))
    const step = cameFrom.get(curr)
    if (!step) break
    segments.unshift({
      from: NODE_MAP.get(step.prevId),
      to: NODE_MAP.get(curr),
      distance_m: step.edge.distance_m,
      distance_type: step.edge.distance_type,
      edge_type: step.edge.edge_type,
      floorChange: step.edge.from_floor !== step.edge.to_floor
    })
    curr = step.prevId
  }

  const totalDistance = segments.reduce((sum, s) => sum + s.distance_m, 0)

  // Ordered unique floors in route
  const floorsInRoute = []
  for (const n of pathNodes) {
    if (floorsInRoute[floorsInRoute.length - 1] !== n.floor) {
      if (!floorsInRoute.includes(n.floor)) floorsInRoute.push(n.floor)
    }
  }

  const instructions = segments.map(seg => {
    if (seg.floorChange) {
      const dir = seg.to.floor > seg.from.floor ? 'up' : 'down'
      const modeWord = verticalMode === 'lift'
        ? 'Take the Lift'
        : verticalMode === 'stairs'
          ? 'Use the Stairs'
          : 'Go'
      return {
        floorChange: true,
        direction: dir,
        fromFloor: seg.from.floor,
        targetFloor: seg.to.floor,
        distance_m: seg.distance_m,
        text: `${modeWord} ${dir} to Floor ${seg.to.floor} (${seg.distance_m.toFixed(1)} m)`
      }
    }

    const dx = seg.to.x_px - seg.from.x_px
    const dy = seg.to.y_px - seg.from.y_px
    let dirText = ''
    if (Math.hypot(dx, dy) > 8) {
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

    const label = seg.to.roomNumber ? `${seg.to.name} (${seg.to.roomNumber})` : seg.to.name
    return {
      floorChange: false,
      floor: seg.to.floor,
      distance_m: seg.distance_m,
      text: `Walk ${dirText}to ${label} (${seg.distance_m.toFixed(2).replace(/\.00$/, '.0')} m)`
    }
  })

  const dest = pathNodes[pathNodes.length - 1]
  instructions.push({
    floorChange: false,
    floor: dest.floor,
    distance_m: 0,
    isArrival: true,
    text: `Arrive at ${dest.name} (Floor ${dest.floor})`
  })

  return {
    pathNodes,
    segments,
    totalDistance,
    floorsInRoute,
    instructions
  }
}

export function getNodeById(id) {
  return NODE_MAP.get(id) || null
}

export default { findShortestPath, getNodeById }
