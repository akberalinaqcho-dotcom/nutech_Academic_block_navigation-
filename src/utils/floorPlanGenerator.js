/**
 * Architectural Floor Plan Generator
 * Creates detailed 2D SVG floor plans from room/route data
 * Generates walls, corridors, doors, and architectural elements
 */

import floorsData from '../data/floors.json'
import roomsData from '../data/rooms.json'
import navigationGraph from '../data/navigationGraph.json'

// Room type configurations for architectural rendering
const ROOM_CONFIG = {
  Lab: { wallThickness: 2, fill: '#e8f0fe', stroke: '#1e3a5f', doorWidth: 1.2 },
  Class: { wallThickness: 2, fill: '#fff3e0', stroke: '#c8a95e', doorWidth: 1.2 },
  Room: { wallThickness: 1.5, fill: '#f5f5f0', stroke: '#9e9e9e', doorWidth: 1.0 },
  Office: { wallThickness: 2, fill: '#e8f5e9', stroke: '#2d7d32', doorWidth: 1.0 },
  Library: { wallThickness: 2.5, fill: '#f3e5f5', stroke: '#9c27b0', doorWidth: 1.5 },
  Cafe: { wallThickness: 2, fill: '#fff8e1', stroke: '#f57f17', doorWidth: 1.5 },
  Shop: { wallThickness: 1.5, fill: '#f5f5f0', stroke: '#9e9e9e', doorWidth: 1.2 },
  Studio: { wallThickness: 2, fill: '#e3f2fd', stroke: '#1976d2', doorWidth: 1.5 },
  'Rest room': { wallThickness: 2, fill: '#e1f5fe', stroke: '#0288d1', doorWidth: 1.0 },
  'Lift/Stairs': { wallThickness: 2, fill: '#fafafa', stroke: '#757575', doorWidth: 2.0 },
  Entrance: { wallThickness: 2, fill: '#e8f5e9', stroke: '#2d7d32', doorWidth: 2.5 },
  Exit: { wallThickness: 2, fill: '#ffebee', stroke: '#c62828', doorWidth: 2.0 }
}

const CORRIDOR_WIDTH = 18
const WALL_THICKNESS = 2
const DOOR_SWING_RADIUS = 12

/**
 * Generate complete architectural floor plan SVG
 */
export function generateFloorPlanSVG(floorNumber) {
  const floor = floorsData.floors.find(f => f.number === floorNumber)
  if (!floor || !floor.available) return null

  const rooms = roomsData.rooms.filter(r => r.floor === floorNumber)
  const routePoints = navigationGraph.nodes.filter(n => n.floor === floorNumber)
  const bounds = floor.bounds

  // Calculate SVG dimensions with padding
  const padding = 60
  const width = (bounds.maxX - bounds.minX) + padding * 2
  const height = (bounds.maxY - bounds.minY) + padding * 2

  // Transform coordinates to SVG space
  const transform = (x, y) => ({
    x: (x - bounds.minX) + padding,
    y: (y - bounds.minY) + padding
  })

  // Return transform function and bounds for external use
  const getTransform = () => transform
  const getBounds = () => bounds
  const getPadding = () => padding

  // Build architectural elements
  const walls = buildWalls(rooms, routePoints, bounds, transform)
  const corridors = buildCorridors(routePoints, bounds, transform)
  const doors = buildDoors(rooms, bounds, transform)
  const roomLabels = buildRoomLabels(rooms, bounds, transform)
  const routePointsSVG = buildRoutePoints(routePoints, bounds, transform)
  const verticalConnections = buildVerticalConnections(floor, bounds, transform)
  const grid = buildGrid(bounds, padding, width, height)

  return {
    width,
    height,
    viewBox: `0 0 ${width} ${height}`,
    elements: {
      grid,
      walls,
      corridors,
      doors,
      roomLabels,
      routePoints: routePointsSVG,
      verticalConnections
    },
    // Expose transform info for coordinate conversion
    _transform: transform,
    _bounds: bounds,
    _padding: padding
  }
}

/**
 * Build corridor centerlines and boundaries
 */
function buildCorridors(routePoints, bounds, transform) {
  if (routePoints.length < 2) return []

  const paths = []
  const halfWidth = CORRIDOR_WIDTH / 2

  // Sort route points by connection order
  const sortedPoints = sortRoutePoints(routePoints)

  for (let i = 0; i < sortedPoints.length - 1; i++) {
    const p1 = sortedPoints[i]
    const p2 = sortedPoints[i + 1]

    const t1 = transform(p1.x, p1.y)
    const t2 = transform(p2.x, p2.y)

    const dx = t2.x - t1.x
    const dy = t2.y - t1.y
    const length = Math.sqrt(dx * dx + dy * dy)
    const angle = Math.atan2(dy, dx)

    // Perpendicular offset for corridor edges
    const perpX = -Math.sin(angle) * halfWidth
    const perpY = Math.cos(angle) * halfWidth

    // Corridor polygon (centerline with width)
    const corridorPath = `
      M ${t1.x + perpX} ${t1.y + perpY}
      L ${t2.x + perpX} ${t2.y + perpY}
      L ${t2.x - perpX} ${t2.y - perpY}
      L ${t1.x - perpX} ${t1.y - perpY}
      Z
    `

    paths.push({
      type: 'corridor',
      d: corridorPath,
      fill: '#fafafa',
      stroke: '#e0e0d8',
      strokeWidth: 0.5,
      opacity: 1
    })

    // Centerline
    paths.push({
      type: 'centerline',
      d: `M ${t1.x} ${t1.y} L ${t2.x} ${t2.y}`,
      stroke: '#d0d0c8',
      strokeWidth: 1,
      strokeDasharray: '8,4',
      opacity: 0.5
    })
  }

  return paths
}

/**
 * Sort route points in connection order
 */
function sortRoutePoints(routePoints) {
  const pointMap = new Map(routePoints.map(p => [p.id, p]))
  const sorted = []
  const visited = new Set()

  // Find starting point (west corridor - lowest x)
  let current = routePoints.reduce((min, p) => p.x < min.x ? p : min)
  sorted.push(current)
  visited.add(current.id)

  while (sorted.length < routePoints.length) {
    const connections = current.connections || []
    let next = null

    for (const conn of connections) {
      if (!visited.has(conn)) {
        next = pointMap.get(conn)
        break
      }
    }

    if (!next) break
    sorted.push(next)
    visited.add(next.id)
    current = next
  }

  return sorted
}

/**
 * Build room walls as architectural polygons
 */
function buildWalls(rooms, routePoints, bounds, transform) {
  const walls = []

  for (const room of rooms) {
    const config = ROOM_CONFIG[room.type] || ROOM_CONFIG.Room
    const roomWalls = buildRoomWalls(room, config, routePoints, bounds, transform)
    walls.push(...roomWalls)
  }

  return walls
}

/**
 * Build individual room walls with proper geometry
 */
function buildRoomWalls(room, config, routePoints, bounds, transform) {
  const walls = []

  // Estimate room dimensions based on type and nearby route points
  const dims = estimateRoomDimensions(room, bounds)
  const { width, height } = dims

  const center = transform(room.x, room.y)
  const halfW = width / 2
  const halfH = height / 2

  // Room rectangle corners
  const corners = [
    { x: center.x - halfW, y: center.y - halfH }, // TL
    { x: center.x + halfW, y: center.y - halfH }, // TR
    { x: center.x + halfW, y: center.y + halfH }, // BR
    { x: center.x - halfW, y: center.y + halfH }  // BL
  ]

  // Determine which wall has the door
  const doorSide = findDoorSide(room, routePoints, corners, center)

  // Build walls as thick lines (architectural style)
  for (let i = 0; i < 4; i++) {
    const next = (i + 1) % 4
    const isDoorWall = i === doorSide
    const doorInfo = isDoorWall ? getDoorInfo(room, i, corners, center, config) : null

    if (isDoorWall && doorInfo) {
      // Wall with door opening - two segments
      walls.push({
        type: 'wall',
        d: `M ${corners[i].x} ${corners[i].y} L ${doorInfo.startX} ${doorInfo.startY}`,
        stroke: config.stroke,
        strokeWidth: config.wallThickness,
        fill: 'none'
      })
      walls.push({
        type: 'wall',
        d: `M ${doorInfo.endX} ${doorInfo.endY} L ${corners[next].x} ${corners[next].y}`,
        stroke: config.stroke,
        strokeWidth: config.wallThickness,
        fill: 'none'
      })

      // Door swing arc
      if (room.doorX && room.doorY) {
        const doorCenter = transform(room.doorX, room.doorY)
        const swingAngle = getDoorSwingAngle(i)
        walls.push({
          type: 'door-swing',
          d: `M ${doorCenter.x} ${doorCenter.y}
              A ${DOOR_SWING_RADIUS} ${DOOR_SWING_RADIUS} 0 0 1
              ${doorCenter.x + Math.cos(swingAngle) * DOOR_SWING_RADIUS}
              ${doorCenter.y + Math.sin(swingAngle) * DOOR_SWING_RADIUS}`,
          stroke: config.stroke,
          strokeWidth: 1,
          fill: 'none',
          strokeDasharray: '4,2',
          opacity: 0.6
        })

        // Door leaf
        walls.push({
          type: 'door-leaf',
          d: `M ${doorCenter.x} ${doorCenter.y} L
              ${doorCenter.x + Math.cos(swingAngle) * DOOR_SWING_RADIUS * 0.9}
              ${doorCenter.y + Math.sin(swingAngle) * DOOR_SWING_RADIUS * 0.9}`,
          stroke: config.stroke,
          strokeWidth: 2,
          fill: 'none'
        })
      }
    } else {
      // Solid wall
      walls.push({
        type: 'wall',
        d: `M ${corners[i].x} ${corners[i].y} L ${corners[next].x} ${corners[next].y}`,
        stroke: config.stroke,
        strokeWidth: config.wallThickness,
        fill: 'none'
      })
    }
  }

  // Room fill with data attribute for clicking
  walls.unshift({
    type: 'room-fill',
    d: `M ${corners[0].x} ${corners[0].y}
        L ${corners[1].x} ${corners[1].y}
        L ${corners[2].x} ${corners[2].y}
        L ${corners[3].x} ${corners[3].y} Z`,
    fill: config.fill,
    stroke: 'none',
    opacity: 0.8,
    'data-room-id': room.id
  })

  return walls
}

/**
 * Estimate room dimensions from type and context
 */
function estimateRoomDimensions(room, bounds) {
  const scale = 5
  const typeSizes = {
    Lab: { w: 20, h: 14 },
    Class: { w: 18, h: 12 },
    Library: { w: 30, h: 20 },
    Cafe: { w: 25, h: 18 },
    Studio: { w: 22, h: 16 },
    Office: { w: 12, h: 10 },
    'Rest room': { w: 10, h: 8 },
    'Lift/Stairs': { w: 9, h: 9 },
    Entrance: { w: 14, h: 10 },
    Exit: { w: 9, h: 9 },
    Shop: { w: 12, h: 10 },
    Room: { w: 14, h: 10 }
  }

  const size = typeSizes[room.type] || typeSizes.Room
  return { width: size.w * scale, height: size.h * scale }
}

/**
 * Find which wall side has the door
 */
function findDoorSide(room, routePoints, corners, center) {
  if (!room.doorX || !room.doorY) return -1

  const doorPos = { x: room.doorX, y: room.doorY }
  const roomCenter = { x: room.x, y: room.y }

  const dx = doorPos.x - roomCenter.x
  const dy = doorPos.y - roomCenter.y

  const absDx = Math.abs(dx)
  const absDy = Math.abs(dy)

  // Determine which wall the door is on
  if (absDx > absDy) {
    return dx > 0 ? 1 : 3 // Right or Left wall
  } else {
    return dy > 0 ? 2 : 0 // Bottom or Top wall
  }
}

/**
 * Calculate door opening coordinates
 */
function getDoorInfo(room, wallIndex, corners, center, config) {
  const doorWidth = config.doorWidth
  const next = (wallIndex + 1) % 4

  const x1 = corners[wallIndex].x
  const y1 = corners[wallIndex].y
  const x2 = corners[next].x
  const y2 = corners[next].y

  const wallLength = Math.sqrt((x2 - x1) ** 2 + (y2 - y1) ** 2)
  const doorCenter = wallLength / 2
  const halfDoor = doorWidth / 2

  const ratio = (doorCenter - halfDoor) / wallLength
  const ratio2 = (doorCenter + halfDoor) / wallLength

  return {
    startX: x1 + (x2 - x1) * ratio,
    startY: y1 + (y2 - y1) * ratio,
    endX: x1 + (x2 - x1) * ratio2,
    endY: y1 + (y2 - y1) * ratio2
  }
}

/**
 * Get door swing angle based on wall
 */
function getDoorSwingAngle(wallIndex) {
  // Door swings into the room
  const angles = [
    Math.PI / 2,    // Top wall - swings down
    0,              // Right wall - swings left
    -Math.PI / 2,   // Bottom wall - swings up
    Math.PI         // Left wall - swings right
  ]
  return angles[wallIndex] || 0
}

/**
 * Build door markers for rooms without detailed walls
 */
function buildDoors(rooms, bounds, transform) {
  const doors = []

  for (const room of rooms) {
    if (room.doorX && room.doorY) {
      const pos = transform(room.doorX, room.doorY)
      doors.push({
        type: 'door-marker',
        cx: pos.x,
        cy: pos.y,
        r: 3,
        fill: '#1e3a5f',
        stroke: 'white',
        strokeWidth: 1
      })
    }
  }

  return doors
}

/**
 * Build room labels
 */
function buildRoomLabels(rooms, bounds, transform) {
  const labels = []

  for (const room of rooms) {
    const pos = transform(room.x, room.y)
    const displayName = room.roomNumber || room.name.substring(0, 16)

    labels.push({
      type: 'room-label',
      x: pos.x,
      y: pos.y + 4,
      text: displayName,
      fontSize: room.type === 'Lab' || room.type === 'Library' ? 9 : 8,
      fill: '#6b6b6b',
      textAnchor: 'middle',
      fontWeight: room.type === 'Lab' || room.type === 'Library' ? 600 : 400
    })
  }

  return labels
}

/**
 * Build route points (corridor nodes)
 */
function buildRoutePoints(routePoints, bounds, transform) {
  return routePoints.map(point => {
    const pos = transform(point.x, point.y)
    return {
      type: 'route-point',
      id: point.id,
      cx: pos.x,
      cy: pos.y,
      r: 6,
      fill: '#1e3a5f',
      opacity: 0.5,
      name: point.name,
      'data-route-point': point.id
    }
  })
}

/**
 * Build vertical connections (lifts/stairs)
 */
function buildVerticalConnections(floor, bounds, transform) {
  const connections = []

  if (floor.verticalConnections) {
    for (const [key, vc] of Object.entries(floor.verticalConnections)) {
      const pos = transform(vc.x, vc.y)
      const isEast = key === 'eastLift'

      connections.push({
        type: 'vertical-connection',
        id: vc.id,
        x: pos.x - 25,
        y: pos.y - 25,
        width: 50,
        height: 50,
        rx: 6,
        fill: isEast ? '#fff8e1' : '#e8f5e9',
        stroke: isEast ? '#c8a95e' : '#2d7d32',
        strokeWidth: 2,
        label: isEast ? '🛗' : '🚶',
        labelX: pos.x,
        labelY: pos.y + 4,
        name: vc.name,
        floors: vc.connectsToFloors,
        'data-vertical-connection': vc.id
      })
    }
  }

  return connections
}

/**
 * Build background grid
 */
function buildGrid(bounds, padding, width, height) {
  const lines = []
  const gridSize = 50

  for (let x = 0; x <= width; x += gridSize) {
    lines.push({
      type: 'grid-line',
      x1: x,
      y1: 0,
      x2: x,
      y2: height,
      stroke: '#f0f0eb',
      strokeWidth: 0.5
    })
  }

  for (let y = 0; y <= height; y += gridSize) {
    lines.push({
      type: 'grid-line',
      x1: 0,
      y1: y,
      x2: width,
      y2: y,
      stroke: '#f0f0eb',
      strokeWidth: 0.5
    })
  }

  return lines
}

/**
 * Convert generated plan to SVG string
 */
export function floorPlanToSVG(plan, options = {}) {
  const { route = null, currentLocation = null, selectedRoom = null } = options

  if (!plan) return '<svg></svg>'

  const { width, height, viewBox, elements } = plan

  let svg = `<svg viewBox="${viewBox}" xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">`

  // Defs for markers
  svg += `
    <defs>
      <marker id="route-arrow" markerWidth="10" markerHeight="7" refX="9" refY="3.5" orient="auto">
        <path d="M0,0 L0,7 L9,3.5 Z" fill="#1e3a5f" />
      </marker>
      <pattern id="wall-hatch" patternUnits="userSpaceOnUse" width="4" height="4">
        <line x1="0" y1="0" x2="4" y2="4" stroke="#1e3a5f" stroke-width="0.5" opacity="0.3"/>
      </pattern>
    </defs>
  `

  // Grid
  if (elements.grid) {
    svg += '<g class="grid">'
    for (const line of elements.grid) {
      svg += `<line x1="${line.x1}" y1="${line.y1}" x2="${line.x2}" y2="${line.y2}" stroke="${line.stroke}" stroke-width="${line.strokeWidth}" />`
    }
    svg += '</g>'
  }

  // Corridors (background)
  if (elements.corridors) {
    svg += '<g class="corridors">'
    for (const corridor of elements.corridors) {
      if (corridor.type === 'corridor') {
        svg += `<path d="${corridor.d}" fill="${corridor.fill}" stroke="${corridor.stroke}" stroke-width="${corridor.strokeWidth}" opacity="${corridor.opacity}" />`
      } else if (corridor.type === 'centerline') {
        svg += `<path d="${corridor.d}" stroke="${corridor.stroke}" stroke-width="${corridor.strokeWidth}" stroke-dasharray="${corridor.strokeDasharray}" opacity="${corridor.opacity}" />`
      }
    }
    svg += '</g>'
  }

  // Room fills
  if (elements.walls) {
    svg += '<g class="rooms">'
    for (const wall of elements.walls) {
      if (wall.type === 'room-fill') {
        const roomIdAttr = wall['data-room-id'] ? `data-room-id="${wall['data-room-id']}"` : ''
        svg += `<path d="${wall.d}" fill="${wall.fill}" opacity="${wall.opacity}" class="map-room" ${roomIdAttr} style="cursor: pointer;" />`
      }
    }
    svg += '</g>'
  }

  // Room walls
  if (elements.walls) {
    svg += '<g class="walls">'
    for (const wall of elements.walls) {
      if (wall.type === 'wall' || wall.type === 'door-swing' || wall.type === 'door-leaf') {
        svg += `<path d="${wall.d}" stroke="${wall.stroke}" stroke-width="${wall.strokeWidth}" fill="${wall.fill || 'none'}" ${wall.strokeDasharray ? `stroke-dasharray="${wall.strokeDasharray}"` : ''} ${wall.opacity ? `opacity="${wall.opacity}"` : ''} />`
      }
    }
    svg += '</g>'
  }

  // Doors
  if (elements.doors) {
    svg += '<g class="doors">'
    for (const door of elements.doors) {
      svg += `<circle cx="${door.cx}" cy="${door.cy}" r="${door.r}" fill="${door.fill}" stroke="${door.stroke}" stroke-width="${door.strokeWidth}" />`
    }
    svg += '</g>'
  }

  // Route points
  if (elements.routePoints) {
    svg += '<g class="route-points">'
    for (const rp of elements.routePoints) {
      svg += `<circle cx="${rp.cx}" cy="${rp.cy}" r="${rp.r}" fill="${rp.fill}" opacity="${rp.opacity}" ${rp['data-route-point'] ? `data-route-point="${rp['data-route-point']}"` : ''} style="cursor: pointer;" />`
    }
    svg += '</g>'
  }

  // Vertical connections
  if (elements.verticalConnections) {
    svg += '<g class="vertical-connections">'
    for (const vc of elements.verticalConnections) {
      svg += `
        <rect x="${vc.x}" y="${vc.y}" width="${vc.width}" height="${vc.height}" rx="${vc.rx}"
              fill="${vc.fill}" stroke="${vc.stroke}" stroke-width="${vc.strokeWidth}" ${vc['data-vertical-connection'] ? `data-vertical-connection="${vc['data-vertical-connection']}"` : ''} style="cursor: pointer;" />
        <text x="${vc.labelX}" y="${vc.labelY}" text-anchor="middle" font-size="16">${vc.label}</text>
        <text x="${vc.labelX}" y="${vc.labelY + 18}" text-anchor="middle" font-size="7" fill="#6b6b6b">${vc.name}</text>
      `
    }
    svg += '</g>'
  }

  // Room labels
  if (elements.roomLabels) {
    svg += '<g class="room-labels">'
    for (const label of elements.roomLabels) {
      const className = label.fontWeight >= 600 ? 'room-label-bold' : 'room-label'
      svg += `<text x="${label.x}" y="${label.y}" text-anchor="${label.textAnchor}" font-size="${label.fontSize}" fill="${label.fill}" font-weight="${label.fontWeight}" class="${className}">${label.text}</text>`
    }
    svg += '</g>'
  }

  // Current route
  if (route && route.length > 1) {
    svg += `<path d="M${route.map(p => `${p.x} ${p.y}`).join(' L')}"
              class="map-route"
              stroke="#1e3a5f" stroke-width="3" fill="none"
              stroke-linecap="round" stroke-linejoin="round"
              marker-mid="url(#route-arrow)"
              filter="drop-shadow(0 2px 4px rgba(30,58,95,0.3))" />`
  }

  // Current location marker
  if (currentLocation) {
    svg += `
      <g class="location-marker" style="animation: pulse 2s ease-in-out infinite;">
        <circle cx="${currentLocation.x}" cy="${currentLocation.y}" r="14" fill="#2d7d32" opacity="0.2" />
        <circle cx="${currentLocation.x}" cy="${currentLocation.y}" r="8" fill="#2d7d32" />
        <circle cx="${currentLocation.x}" cy="${currentLocation.y}" r="3" fill="white" />
      </g>
      <style>
        @keyframes pulse {
          0%, 100% { transform: scale(1); opacity: 1; }
          50% { transform: scale(1.4); opacity: 0.5; }
        }
        .location-marker { transform-origin: center; }
      </style>
    `
  }

  // Selected room highlight
  if (selectedRoom) {
    svg += `
      <circle cx="${selectedRoom.x}" cy="${selectedRoom.y}" r="18"
              fill="none" stroke="#c62828" stroke-width="2" stroke-dasharray="6,4" />
    `
  }

  svg += '</svg>'
  return svg
}

export default {
  generateFloorPlanSVG,
  floorPlanToSVG
}