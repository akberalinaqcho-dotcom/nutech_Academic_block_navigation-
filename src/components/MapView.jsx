import { useRef, useEffect, useState, useCallback, useMemo, Suspense } from 'react'
import { useMapStore, ALL_EXACT_ROOMS, GRAPH_NODES } from '../hooks/useMapStore'
import { EXACT_FLOOR_PLANS } from '../data/exactFloorPlans'
import { OUTDOOR_LOCATIONS } from '../data/outdoorCampusData'
import { getNodeById } from '../algorithms/astar'
import ErrorBoundary from './ErrorBoundary'
import { MapLoading } from './Loading'

const ZoomInIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="12" y1="5" x2="12" y2="19" />
    <line x1="5" y1="12" x2="19" y2="12" />
  </svg>
)

const ZoomOutIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="5" y1="12" x2="19" y2="12" />
  </svg>
)

const FitIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" />
  </svg>
)

const LocationIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="3" />
    <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
    <circle cx="12" cy="12" r="7" />
  </svg>
)

const SearchIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="11" cy="11" r="8" />
    <line x1="21" y1="21" x2="16.65" y2="16.65" />
  </svg>
)

const DirectionsIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polygon points="3 11 22 2 13 21 11 13 3 11" />
  </svg>
)

const SwapIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M7 16V4M7 4L3 8M7 4l4 4M17 8v12M17 20l4-4M17 20l-4-4" />
  </svg>
)

/**
 * Compute character position, angle, current floor, and walked/remaining points from walkDistanceM
 */
function computeCharacterState(routeSegments, pathNodes, walkDistanceM, totalDistance) {
  if (!pathNodes || pathNodes.length === 0) return null
  if (!routeSegments || routeSegments.length === 0 || totalDistance <= 0) {
    const n = pathNodes[0]
    return {
      x: n.x_px,
      y: n.y_px,
      floor: n.floor,
      angleDeg: 0,
      isFloorTransition: false,
      transitionText: '',
      stepText: n.name,
      segIndex: 0,
      walkedSegmentPoints: []
    }
  }

  let acc = 0
  for (let i = 0; i < routeSegments.length; i++) {
    const seg = routeSegments[i]
    const segEnd = acc + seg.distance_m

    if (walkDistanceM <= segEnd || i === routeSegments.length - 1) {
      const t = seg.distance_m > 0
        ? Math.min(1, Math.max(0, (walkDistanceM - acc) / seg.distance_m))
        : 1

      if (seg.floorChange) {
        const onTarget = t >= 0.5
        const activeNode = onTarget ? seg.to : seg.from
        return {
          x: activeNode.x_px,
          y: activeNode.y_px,
          floor: activeNode.floor,
          angleDeg: seg.to.floor > seg.from.floor ? -90 : 90,
          isFloorTransition: true,
          transitionText: `Stairs/Lift: Floor ${seg.from.floor} → Floor ${seg.to.floor} (${seg.distance_m.toFixed(1)} m)`,
          stepText: `Floor ${seg.from.floor} → Floor ${seg.to.floor}`,
          segIndex: i,
          segT: t
        }
      }

      const x = seg.from.x_px + (seg.to.x_px - seg.from.x_px) * t
      const y = seg.from.y_px + (seg.to.y_px - seg.from.y_px) * t
      const angleDeg = (Math.atan2(seg.to.y_px - seg.from.y_px, seg.to.x_px - seg.from.x_px) * 180) / Math.PI

      return {
        x,
        y,
        floor: seg.from.floor,
        angleDeg,
        isFloorTransition: false,
        transitionText: '',
        stepText: `${seg.from.name} → ${seg.to.name} (${seg.distance_m.toFixed(2).replace(/\.00$/, '.0')} m)`,
        segIndex: i,
        segT: t
      }
    }

    acc = segEnd
  }

  const last = pathNodes[pathNodes.length - 1]
  return {
    x: last.x_px,
    y: last.y_px,
    floor: last.floor,
    angleDeg: 0,
    isFloorTransition: false,
    transitionText: '',
    stepText: `Arrived at ${last.name}`,
    segIndex: routeSegments.length - 1,
    segT: 1
  }
}

function MapViewInner() {
  const {
    selectedFloor,
    setSelectedFloor,
    selectedRoom,
    setSelectedRoom,
    startLocation,
    setStartLocation,
    currentRoute,
    routeSegments,
    routeDistance,
    routeFloors,
    routeError,
    clearRoute,
    swapLocations,
    mapTransform,
    setMapTransform,
    isWalking,
    walkDistanceM,
    walkSpeed,
    startWalk,
    pauseWalk,
    resumeWalk,
    stopWalk,
    setWalkDistanceM,
    setWalkSpeed,
    showAnnotations,
    setShowAnnotations,
    verticalMode,
    setVerticalMode,
    indoorSidebarOpen,
    setIndoorSidebarOpen,
    combinedJourney,
    clearCombinedJourney,
    indoorToOutdoor,
    setIndoorToOutdoor,
    clearIndoorToOutdoor,
    enterOutdoorFromIndoor,
    setNavigationMode,
  } = useMapStore()

  const containerRef = useRef(null)
  const [isDragging, setIsDragging] = useState(false)
  const dragInfoRef = useRef({ active: false, moved: false, startX: 0, startY: 0, tx: 0, ty: 0 })
  const [hoveredRoomId, setHoveredRoomId] = useState(null)

  const [searchText, setSearchText] = useState('')
  const [searchFocused, setSearchFocused] = useState(false)
  const [directionsOpen, setDirectionsOpen] = useState(false)
  const [pickingMode, setPickingMode] = useState(null) // null | 'start' | 'dest'
  const [activeField, setActiveField] = useState(null) // 'from' | 'to' | null
  const [fromQuery, setFromQuery] = useState('')
  const [toQuery, setToQuery] = useState('')

  const floorPlan = useMemo(() => EXACT_FLOOR_PLANS[selectedFloor] || null, [selectedFloor])

  useEffect(() => {
    if (startLocation && selectedRoom) setDirectionsOpen(true)
  }, [startLocation, selectedRoom])

  useEffect(() => {
    setFromQuery(startLocation ? `${startLocation.name} (F${startLocation.floor})` : '')
  }, [startLocation])

  useEffect(() => {
    setToQuery(selectedRoom ? `${selectedRoom.name} (F${selectedRoom.floor})` : '')
  }, [selectedRoom])

  useEffect(() => {
    const handleSetLocMode = () => {
      setPickingMode('start')
      setDirectionsOpen(true)
    }
    window.addEventListener('set-current-location', handleSetLocMode)
    return () => window.removeEventListener('set-current-location', handleSetLocMode)
  }, [])

  // Fit exact floor plan into viewport
  const fitToScreen = useCallback(() => {
    const container = containerRef.current
    if (!container || !floorPlan) return
    const rect = container.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return

    const padX = 16
    const padY = 16
    const availW = Math.max(200, rect.width - padX)
    const availH = Math.max(200, rect.height - padY)
    const scale = Math.min(availW / floorPlan.width, availH / floorPlan.height, 1.65)
    const x = (rect.width - floorPlan.width * scale) / 2
    const y = (rect.height - floorPlan.height * scale) / 2

    setMapTransform({ x, y, scale })
  }, [floorPlan, setMapTransform])

  useEffect(() => {
    const timer = setTimeout(fitToScreen, 40)
    return () => clearTimeout(timer)
  }, [selectedFloor, indoorSidebarOpen, fitToScreen])

  // Character walking animation loop (requestAnimationFrame)
  const walkDistRef = useRef(walkDistanceM)
  walkDistRef.current = walkDistanceM

  useEffect(() => {
    if (!isWalking || routeDistance == null || routeDistance <= 0) return

    let rafId = null
    let lastTime = performance.now()
    const baseMetersPerSec = 4.5 // ~6 seconds for a 28m corridor

    const tick = (now) => {
      const dt = Math.min((now - lastTime) / 1000, 0.1)
      lastTime = now

      const nextDist = walkDistRef.current + dt * baseMetersPerSec * walkSpeed
      if (nextDist >= routeDistance) {
        setWalkDistanceM(routeDistance)
        pauseWalk()
        const dest = currentRoute?.[currentRoute.length - 1]
        if (dest && dest.floor !== useMapStore.getState().selectedFloor) {
          setSelectedFloor(dest.floor)
        }
        const pendingOutdoor = useMapStore.getState().indoorToOutdoor
        if (pendingOutdoor && pendingOutdoor.outdoorDestId && dest?.id === 'F2-01') {
          const outLoc = OUTDOOR_LOCATIONS.find(l => l.id === pendingOutdoor.outdoorDestId)
          if (outLoc) {
            setTimeout(() => {
              enterOutdoorFromIndoor(outLoc, routeDistance)
            }, 350)
          }
        }
        return
      }

      setWalkDistanceM(nextDist)

      // Auto-switch floor to follow character across stairs/lifts
      const charState = computeCharacterState(routeSegments, currentRoute, nextDist, routeDistance)
      if (charState && charState.floor !== useMapStore.getState().selectedFloor) {
        setSelectedFloor(charState.floor)
      }

      rafId = requestAnimationFrame(tick)
    }

    rafId = requestAnimationFrame(tick)
    return () => {
      if (rafId) cancelAnimationFrame(rafId)
    }
  }, [isWalking, walkSpeed, routeDistance, routeSegments, currentRoute, setWalkDistanceM, pauseWalk, setSelectedFloor])

  // Compute current character state
  const characterState = useMemo(() => {
    if (!currentRoute || currentRoute.length < 2) return null
    if (!isWalking && walkDistanceM <= 0) return null
    return computeCharacterState(routeSegments, currentRoute, walkDistanceM, routeDistance || 0)
  }, [currentRoute, routeSegments, walkDistanceM, routeDistance, isWalking])

  // Active shortest-path runs on the currently viewed floor
  const floorRouteRuns = useMemo(() => {
    if (!currentRoute || currentRoute.length < 2) return []
    const runs = []
    let currentRun = []

    for (const node of currentRoute) {
      if (node.floor === selectedFloor) {
        currentRun.push({ x: node.x_px, y: node.y_px, node })
      } else {
        if (currentRun.length > 0) {
          runs.push(currentRun)
          currentRun = []
        }
      }
    }
    if (currentRun.length > 0) runs.push(currentRun)
    return runs
  }, [currentRoute, selectedFloor])

  // Walked segments polyline on current floor (green trail behind character)
  const walkedFloorRuns = useMemo(() => {
    if (!characterState || !routeSegments || routeSegments.length === 0) return []
    const runs = []
    let cur = []

    for (let i = 0; i < routeSegments.length; i++) {
      const seg = routeSegments[i]
      if (i > characterState.segIndex) break
      if (seg.floorChange || seg.from.floor !== selectedFloor || seg.to.floor !== selectedFloor) {
        if (cur.length > 0) {
          runs.push(cur)
          cur = []
        }
        continue
      }

      if (cur.length === 0) cur.push({ x: seg.from.x_px, y: seg.from.y_px })
      if (i < characterState.segIndex) {
        cur.push({ x: seg.to.x_px, y: seg.to.y_px })
      } else {
        cur.push({ x: characterState.x, y: characterState.y })
      }
    }
    if (cur.length > 0) runs.push(cur)
    return runs
  }, [characterState, routeSegments, selectedFloor])

  // Searchable locations across all 8 floors (rooms + route points)
  const searchableLocations = useMemo(() => {
    const roomsList = ALL_EXACT_ROOMS.map(r => ({
      ...r,
      searchKey: `${r.name} ${r.roomNumber || ''} ${r.type} ${r.id} floor ${r.floor}`.toLowerCase()
    }))
    const routePtsList = GRAPH_NODES.filter(n => n.type === 'Route point').map(n => ({
      ...n,
      searchKey: `${n.name} point ${n.pointNo} ${n.id} floor ${n.floor}`.toLowerCase()
    }))
    return [...roomsList, ...routePtsList]
  }, [])

  const quickSearchResults = useMemo(() => {
    const q = searchText.trim().toLowerCase()
    if (!q) return searchableLocations.slice(0, 10)
    return searchableLocations.filter(r => r.searchKey.includes(q)).slice(0, 12)
  }, [searchText, searchableLocations])

  const fieldSearchResults = useMemo(() => {
    const raw = activeField === 'from' ? fromQuery : activeField === 'to' ? toQuery : ''
    const q = raw.trim().toLowerCase()
    if (!q) return searchableLocations.slice(0, 10)
    return searchableLocations.filter(r => r.searchKey.includes(q)).slice(0, 12)
  }, [activeField, fromQuery, toQuery, searchableLocations])

  // Wheel zoom & drag pan
  const handleWheel = useCallback((e) => {
    e.preventDefault()
    const rect = containerRef.current?.getBoundingClientRect()
    if (!rect) return

    const mouseX = e.clientX - rect.left
    const mouseY = e.clientY - rect.top
    const zoomFactor = e.deltaY > 0 ? 0.88 : 1.14
    const newScale = Math.min(Math.max(mapTransform.scale * zoomFactor, 0.25), 5)

    const newX = mouseX - (mouseX - mapTransform.x) * (newScale / mapTransform.scale)
    const newY = mouseY - (mouseY - mapTransform.y) * (newScale / mapTransform.scale)

    setMapTransform({ x: newX, y: newY, scale: newScale })
  }, [mapTransform, setMapTransform])

  const handleMouseDown = useCallback((e) => {
    if (e.button !== 0) return
    if (e.target.closest('.gm-overlay-ui')) return
    dragInfoRef.current = {
      active: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      tx: mapTransform.x,
      ty: mapTransform.y
    }
    setIsDragging(true)
  }, [mapTransform])

  useEffect(() => {
    const onMove = (e) => {
      const info = dragInfoRef.current
      if (!info.active) return
      const dx = e.clientX - info.startX
      const dy = e.clientY - info.startY
      if (Math.abs(dx) > 4 || Math.abs(dy) > 4) info.moved = true
      setMapTransform(prev => ({
        ...prev,
        x: info.tx + dx,
        y: info.ty + dy
      }))
    }
    const onUp = () => {
      if (dragInfoRef.current.active) {
        dragInfoRef.current.active = false
        setIsDragging(false)
      }
    }
    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
    return () => {
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
    }
  }, [setMapTransform])

  const zoomAtCenter = useCallback((factor) => {
    const rect = containerRef.current?.getBoundingClientRect()
    if (!rect) return
    const cx = rect.width / 2
    const cy = rect.height / 2
    setMapTransform(prev => {
      const newScale = Math.min(Math.max(prev.scale * factor, 0.25), 5)
      return {
        x: cx - (cx - prev.x) * (newScale / prev.scale),
        y: cy - (cy - prev.y) * (newScale / prev.scale),
        scale: newScale
      }
    })
  }, [setMapTransform])

  const centerOnStart = useCallback(() => {
    const rect = containerRef.current?.getBoundingClientRect()
    if (!startLocation || !rect) return
    if (startLocation.floor !== selectedFloor) {
      setSelectedFloor(startLocation.floor)
      return
    }
    const cx = rect.width / 2
    const cy = rect.height / 2
    const sx = startLocation.center_x ?? startLocation.x_px ?? 764
    const sy = (startLocation.center_y ?? startLocation.y_px ?? 420) + (floorPlan?.svgTop || 0)
    setMapTransform(prev => ({
      ...prev,
      x: cx - sx * prev.scale,
      y: cy - sy * prev.scale
    }))
  }, [startLocation, selectedFloor, floorPlan, setSelectedFloor, setMapTransform])

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return
      if (e.key === '=' || e.key === '+') { e.preventDefault(); zoomAtCenter(1.25) }
      else if (e.key === '-') { e.preventDefault(); zoomAtCenter(0.8) }
      else if (e.key === '0') { e.preventDefault(); fitToScreen() }
      else if (e.key === 'c' && startLocation) { centerOnStart() }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [zoomAtCenter, fitToScreen, centerOnStart, startLocation])

  const handleRoomSelect = (room) => {
    if (dragInfoRef.current.moved) return
    if (pickingMode === 'start') {
      setStartLocation(room)
      setPickingMode(null)
    } else if (pickingMode === 'dest') {
      setSelectedRoom(room)
      setPickingMode(null)
    } else {
      setSelectedRoom(room)
    }
  }

  const handleRoutePointClick = (pt) => {
    if (dragInfoRef.current.moved) return
    if (pickingMode === 'dest') {
      setSelectedRoom(pt)
      setPickingMode(null)
    } else {
      setStartLocation(pt)
      setPickingMode(null)
    }
  }

  const handlePickFromSearch = (node, target = 'place') => {
    setSelectedFloor(node.floor)
    if (target === 'from') {
      setStartLocation(node)
      setActiveField(null)
    } else if (target === 'to') {
      setSelectedRoom(node)
      setActiveField(null)
    } else {
      setSelectedRoom(node)
      setSearchText(node.name)
      setSearchFocused(false)
    }
  }

  if (!floorPlan) return null

  const startX = startLocation?.x_px
  const startY = startLocation?.y_px
  const destX = selectedRoom?.center_x ?? selectedRoom?.x_px
  const destY = selectedRoom?.center_y ?? selectedRoom?.y_px

  const hasFinishedWalk = routeDistance != null && routeDistance > 0 && walkDistanceM >= routeDistance

  return (
    <div
      className="map-container"
      ref={containerRef}
      onWheel={handleWheel}
      onMouseDown={handleMouseDown}
      style={{
        background: '#fbfaf7',
        cursor: pickingMode ? 'crosshair' : isDragging ? 'grabbing' : 'grab'
      }}
    >
      {/* Seamless Outdoor -> Indoor Combined Journey Banner */}
      {combinedJourney && (
        <div className="gm-overlay-ui" style={{
          position: 'absolute',
          top: '14px',
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 22,
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          padding: '8px 14px',
          background: 'rgba(15, 41, 74, 0.94)',
          color: '#ffffff',
          borderRadius: '12px',
          border: '1px solid #ff6b4a',
          boxShadow: '0 8px 22px rgba(15, 41, 74, 0.25)',
          fontSize: '0.78rem',
          fontWeight: 600,
          whiteSpace: 'nowrap',
        }}>
          <span style={{ color: '#fed7aa' }}>Campus → Indoor:</span>
          <span>
            {combinedJourney.outdoorStartName} ({combinedJourney.outdoorDistM} m) + {(routeDistance || 0).toFixed(1)} m Inside ={' '}
            <strong style={{ color: '#ff6b4a' }}>{(combinedJourney.outdoorDistM + (routeDistance || 0)).toFixed(1)} m total</strong>
          </span>
          <button
            type="button"
            onClick={() => setNavigationMode('outdoor')}
            style={{ padding: '4px 8px', borderRadius: '6px', border: 'none', background: '#ff6b4a', color: '#fff', fontWeight: 700, cursor: 'pointer', fontSize: '0.72rem' }}
          >
            ← Campus Map
          </button>
          <button
            type="button"
            onClick={clearCombinedJourney}
            style={{ border: 'none', background: 'transparent', color: '#cbd5e1', cursor: 'pointer', fontWeight: 700 }}
            title="Dismiss"
          >
            ×
          </button>
        </div>
      )}

      {/* Picking Mode Banner */}
      {pickingMode && (
        <div className="gm-picking-banner gm-overlay-ui">
          <span>
            Click any room or point on Floor 1–8 to set <strong>{pickingMode === 'start' ? 'Starting Point' : 'Destination'}</strong>
          </span>
          <button onClick={() => setPickingMode(null)}>Cancel</button>
        </div>
      )}

      {/* Character Walk Progress Banner */}
      {characterState && !pickingMode && (
        <div className="gm-walk-banner gm-overlay-ui">
          <div className="gm-walk-status">
            <span className="gm-walk-badge">
              akber naqcho ·{' '}
              {characterState.isFloorTransition
                ? characterState.transitionText
                : hasFinishedWalk
                  ? `Arrived at ${selectedRoom?.name}!`
                  : characterState.stepText}
            </span>
            <span className="gm-walk-dist">
              {walkDistanceM.toFixed(1)} / {(routeDistance || 0).toFixed(1)} meter
            </span>
          </div>
          <div className="gm-walk-controls">
            <button onClick={isWalking ? pauseWalk : resumeWalk}>
              {isWalking ? 'Pause' : hasFinishedWalk ? 'Replay' : 'Resume'}
            </button>
            <button onClick={() => setWalkSpeed(walkSpeed === 1 ? 2 : 1)}>
              {walkSpeed}x
            </button>
            <button onClick={stopWalk}>Stop</button>
          </div>
        </div>
      )}

      {/* Top-Left Google Maps Floating Search & Directions Box */}
      <div className="gm-search-card gm-overlay-ui">
        {!directionsOpen ? (
          <div className="gm-search-bar-wrap">
            <SearchIcon />
            <input
              type="search"
              className="gm-search-input"
              placeholder="Search rooms, labs, points (F1–F8)..."
              value={searchText}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
              onChange={(e) => {
                setSearchText(e.target.value)
                setSearchFocused(true)
              }}
            />
            {searchText && (
              <button className="gm-clear-x" onClick={() => setSearchText('')} aria-label="Clear search">&times;</button>
            )}
            <button
              className="gm-directions-trigger"
              onClick={() => setDirectionsOpen(true)}
              title="Directions & Distance"
              aria-label="Open directions"
            >
              <DirectionsIcon />
            </button>

            {searchFocused && quickSearchResults.length > 0 && (
              <div className="gm-dropdown">
                {quickSearchResults.map(node => (
                  <button
                    key={node.id}
                    className="gm-dropdown-item"
                    onMouseDown={(e) => {
                      e.preventDefault()
                      handlePickFromSearch(node, 'place')
                    }}
                  >
                    <span className="gm-floor-tag">F{node.floor}</span>
                    <span className="gm-item-name">
                      {node.name} {node.roomNumber && !node.name.includes(node.roomNumber) ? `(${node.roomNumber})` : ''}
                    </span>
                    <span className="gm-item-type">{node.type}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="gm-directions-box">
            <div className="gm-dir-header">
              <span>Shortest Path &amp; Distance</span>
              <button className="gm-close-dir" onClick={() => setDirectionsOpen(false)} title="Collapse">&times;</button>
            </div>

            <div className="gm-dir-fields">
              <div className="gm-dir-row">
                <span className="gm-dot-start" />
                <input
                  type="text"
                  className="gm-dir-input"
                  placeholder="Starting point (e.g., Entrance, F1-P1)"
                  value={fromQuery}
                  onFocus={() => setActiveField('from')}
                  onBlur={() => setTimeout(() => setActiveField(null), 180)}
                  onChange={(e) => {
                    setFromQuery(e.target.value)
                    setActiveField('from')
                  }}
                />
                <button
                  className={`gm-pin-pick ${pickingMode === 'start' ? 'active' : ''}`}
                  onClick={() => setPickingMode(pickingMode === 'start' ? null : 'start')}
                >
                  Pick
                </button>
              </div>

              <div className="gm-dir-row">
                <span className="gm-dot-dest" />
                <input
                  type="text"
                  className="gm-dir-input"
                  placeholder="Destination (e.g., Room 301, Lab 5)"
                  value={toQuery}
                  onFocus={() => setActiveField('to')}
                  onBlur={() => setTimeout(() => setActiveField(null), 180)}
                  onChange={(e) => {
                    setToQuery(e.target.value)
                    setActiveField('to')
                  }}
                />
                <button
                  className={`gm-pin-pick ${pickingMode === 'dest' ? 'active' : ''}`}
                  onClick={() => setPickingMode(pickingMode === 'dest' ? null : 'dest')}
                >
                  Pick
                </button>
              </div>

              <button className="gm-swap-btn" onClick={swapLocations} title="Swap start and destination">
                <SwapIcon />
              </button>
            </div>

            {activeField && fieldSearchResults.length > 0 && (
              <div className="gm-dropdown">
                {fieldSearchResults.map(node => (
                  <button
                    key={node.id}
                    className="gm-dropdown-item"
                    onMouseDown={(e) => {
                      e.preventDefault()
                      handlePickFromSearch(node, activeField)
                    }}
                  >
                    <span className="gm-floor-tag">F{node.floor}</span>
                    <span className="gm-item-name">
                      {node.name} {node.roomNumber && !node.name.includes(node.roomNumber) ? `(${node.roomNumber})` : ''}
                    </span>
                    <span className="gm-item-type">{node.type}</span>
                  </button>
                ))}
              </div>
            )}

            {routeError && <div className="gm-route-alert">{routeError}</div>}

            {/* Lift vs Stairs vertical choice */}
            <div className="gm-vert-mode-row" role="group" aria-label="Floor transition preference">
              {[
                { key: 'auto', label: 'Shortest' },
                { key: 'lift', label: 'Use Lift' },
                { key: 'stairs', label: 'Use Stairs' },
              ].map(opt => (
                <button
                  key={opt.key}
                  type="button"
                  className={`gm-vert-btn ${verticalMode === opt.key ? 'active' : ''}`}
                  onClick={() => setVerticalMode(opt.key)}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* Indoor -> Outdoor Campus Exit selector */}
            <div style={{ margin: '6px 0' }}>
              <select
                value={indoorToOutdoor?.outdoorDestId || ''}
                onChange={(e) => {
                  const val = e.target.value
                  if (!val) {
                    clearIndoorToOutdoor()
                    return
                  }
                  const outLoc = OUTDOOR_LOCATIONS.find(l => l.id === val)
                  const f2Entrance = getNodeById('F2-01')
                  if (outLoc && f2Entrance) {
                    setSelectedRoom(f2Entrance)
                    setIndoorToOutdoor({
                      outdoorDestId: outLoc.id,
                      outdoorDestName: outLoc.name,
                      indoorDistM: 0,
                      autoStartOutdoor: false,
                    })
                  }
                }}
                style={{
                  width: '100%',
                  padding: '6px 8px',
                  borderRadius: '8px',
                  border: '1px solid #fed7aa',
                  background: '#fff7ed',
                  color: '#0f294a',
                  fontSize: '0.76rem',
                  fontWeight: 600,
                }}
                title="Walk out of Floor 2 Main Entrance onto the Campus Google Map"
              >
                <option value="">Or exit to Campus Point (Outdoor)…</option>
                {OUTDOOR_LOCATIONS.map(l => (
                  <option key={l.id} value={l.id}>Exit → {l.name}</option>
                ))}
              </select>
            </div>

            {currentRoute && routeDistance != null && (
              <div className="gm-route-summary">
                <div className="gm-route-stats">
                  <strong>{routeDistance.toFixed(2).replace(/\.00$/, '.0')} m</strong>
                  <span>shortest distance</span>
                </div>
                {routeFloors && routeFloors.length > 1 && (
                  <div className="gm-route-floors">
                    {routeFloors.map((f, idx) => (
                      <span key={f} style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <button
                          className={`gm-floor-chip ${selectedFloor === f ? 'active' : ''}`}
                          onClick={() => setSelectedFloor(f)}
                        >
                          F{f}
                        </button>
                        {idx < routeFloors.length - 1 && <span>&rarr;</span>}
                      </span>
                    ))}
                  </div>
                )}
                <div className="gm-route-actions-row">
                  <button
                    className="gm-btn-primary"
                    style={{ padding: '6px 12px', fontSize: '0.78rem' }}
                    onClick={isWalking ? pauseWalk : hasFinishedWalk || walkDistanceM === 0 ? startWalk : resumeWalk}
                  >
                    {isWalking ? 'Pause' : hasFinishedWalk ? 'Replay Character' : walkDistanceM > 0 ? 'Resume' : 'Start Character'}
                  </button>
                  <button className="gm-link-btn" onClick={clearRoute}>Clear</button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Floating Place Card when a room/point is selected (hidden once walking starts) */}
      {selectedRoom && !isWalking && walkDistanceM === 0 && (
        <div className="gm-place-card gm-overlay-ui">
          <div className="gm-place-top">
            <div>
              <div className="gm-place-badges">
                <span className="gm-floor-tag">Floor {selectedRoom.floor}</span>
                <span className="gm-type-tag">{selectedRoom.type}</span>
              </div>
              <h3 className="gm-place-title">
                {selectedRoom.name}
                {selectedRoom.roomNumber && !selectedRoom.name.includes(selectedRoom.roomNumber) ? ` (${selectedRoom.roomNumber})` : ''}
              </h3>
              <div className="gm-place-sub">ID: {selectedRoom.id} · Point #{selectedRoom.pointNo}</div>
            </div>
            <button className="gm-clear-x" onClick={() => setSelectedRoom(null)} aria-label="Close">&times;</button>
          </div>

          <div className="gm-place-actions">
            <button
              className="gm-btn-primary"
              onClick={() => {
                setDirectionsOpen(true)
                if (startLocation) startWalk()
                else setPickingMode('start')
              }}
            >
              {startLocation ? 'Start Walk' : 'Directions'}
            </button>
            <button
              className="gm-btn-secondary"
              onClick={() => {
                setStartLocation(selectedRoom)
                setDirectionsOpen(true)
              }}
            >
              Set as Start
            </button>
          </div>
        </div>
      )}

      {/* Exact 1528x980 (1528x930 on F2) Architectural Floor Plan */}
      <div
        className="map-wrapper"
        style={{
          width: `${floorPlan.width}px`,
          height: `${floorPlan.height}px`,
          transform: `translate(${mapTransform.x}px, ${mapTransform.y}px) scale(${mapTransform.scale})`,
          transformOrigin: '0 0',
          position: 'relative',
          background: '#fbfaf7',
          boxShadow: '0 4px 24px rgba(0,0,0,0.08)',
          borderRadius: '4px',
          fontFamily: 'Arial, Helvetica, sans-serif',
          overflow: 'hidden'
        }}
      >
        {/* Floor Plan Title Header */}
        <h1 style={{ position: 'absolute', left: '60px', top: '44px', margin: 0, fontSize: '40px', color: '#1d2a3a', pointerEvents: 'none' }}>
          {floorPlan.title}
        </h1>
        <div style={{ position: 'absolute', left: '60px', top: '98px', fontSize: '18px', color: '#4b5768', pointerEvents: 'none' }}>
          {floorPlan.subtitle}
        </div>
        {showAnnotations && (
          <div style={{ position: 'absolute', right: '60px', top: '104px', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '14px', color: '#4b5768', pointerEvents: 'none' }}>
            <div style={{ width: '12px', height: '12px', borderRadius: '6px', background: '#1f5fae', border: '2px solid #ffffff', boxSizing: 'border-box' }} />
            Point at each room, lab, lift and stairs door
          </div>
        )}

        {/* Exact SVG Architecture + Interactive Route & Walking Character */}
        <svg
          width={floorPlan.svgWidth}
          height={floorPlan.svgHeight}
          viewBox={`0 0 ${floorPlan.svgWidth} ${floorPlan.svgHeight}`}
          style={{ position: 'absolute', left: 0, top: `${floorPlan.svgTop}px`, display: 'block' }}
          role="img"
          aria-label={floorPlan.title}
        >
          {/* Base Architectural SVG from Building Floor Plans (1).html */}
          <g dangerouslySetInnerHTML={{ __html: floorPlan.svgInner }} />

          {/* Interactive Clickable Room Hitboxes */}
          <g className="interactive-rooms">
            {floorPlan.rooms.map(room => {
              const isSelected = selectedRoom?.id === room.id
              const isStart = startLocation?.id === room.id
              const isHovered = hoveredRoomId === room.id

              const fill = isSelected
                ? 'rgba(26, 115, 232, 0.22)'
                : isStart
                  ? 'rgba(24, 128, 56, 0.16)'
                  : isHovered
                    ? 'rgba(26, 115, 232, 0.12)'
                    : 'transparent'

              const stroke = isSelected
                ? '#1a73e8'
                : isStart
                  ? '#188038'
                  : isHovered
                    ? '#4285f4'
                    : 'transparent'

              const commonProps = {
                'data-room-id': room.id,
                fill,
                stroke,
                strokeWidth: isSelected || isStart ? 4 : 2.5,
                style: { cursor: pickingMode ? 'crosshair' : 'pointer', transition: 'fill 120ms ease, stroke 120ms ease' },
                onMouseEnter: () => setHoveredRoomId(room.id),
                onMouseLeave: () => setHoveredRoomId(null),
                onClick: (e) => {
                  e.stopPropagation()
                  handleRoomSelect(room)
                }
              }

              if (room.shape.kind === 'path') {
                return (
                  <path key={room.id} d={room.shape.d} {...commonProps}>
                    <title>{room.name} (Click to select)</title>
                  </path>
                )
              }
              return (
                <rect
                  key={room.id}
                  x={room.shape.x}
                  y={room.shape.y}
                  width={room.shape.width}
                  height={room.shape.height}
                  {...commonProps}
                >
                  <title>{room.name} (Click to select)</title>
                </rect>
              )
            })}
          </g>

          {/* Clickable Route Points */}
          <g className="interactive-route-points">
            {floorPlan.routePoints.map(pt => {
              const isStartPt = startLocation?.id === pt.id
              const isDestPt = selectedRoom?.id === pt.id
              return (
                <g
                  key={pt.id}
                  transform={`translate(${pt.x_px}, ${pt.y_px})`}
                  style={{ cursor: 'pointer' }}
                  data-route-point={pt.id}
                  onClick={(e) => {
                    e.stopPropagation()
                    handleRoutePointClick(pt)
                  }}
                >
                  <circle
                    r={isStartPt || isDestPt ? 12 : 9}
                    fill={isStartPt ? '#1a73e8' : isDestPt ? '#ea4335' : 'rgba(29,42,58,0.12)'}
                    stroke="#ffffff"
                    strokeWidth="2"
                  />
                  <circle r="3.5" fill={isStartPt || isDestPt ? '#ffffff' : '#1f5fae'} />
                  <title>{pt.name} ({pt.id}) — Click to set as Start</title>
                </g>
              )
            })}
          </g>

          {/* Active A* Shortest Route (Blue Path) */}
          {floorRouteRuns.map((run, idx) => {
            if (run.length < 2) return null
            const pts = run.map(p => `${p.x},${p.y}`).join(' ')
            return (
              <g key={`route-run-${idx}`} pointerEvents="none">
                <polyline
                  points={pts}
                  fill="none"
                  stroke="#174ea6"
                  strokeWidth="12"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  opacity="0.9"
                />
                <polyline
                  points={pts}
                  fill="none"
                  stroke="#4285f4"
                  strokeWidth="7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <polyline
                  points={pts}
                  fill="none"
                  stroke="#ffffff"
                  strokeWidth="3"
                  strokeDasharray="8 14"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="gm-route-flow"
                />
              </g>
            )
          })}

          {/* Already-Walked Trail (Green Path behind Character) */}
          {walkedFloorRuns.map((run, idx) => {
            if (run.length < 2) return null
            const pts = run.map(p => `${p.x},${p.y}`).join(' ')
            return (
              <polyline
                key={`walked-run-${idx}`}
                points={pts}
                fill="none"
                stroke="#188038"
                strokeWidth="8"
                strokeLinecap="round"
                strokeLinejoin="round"
                pointerEvents="none"
              />
            )
          })}

          {/* Starting Point Marker */}
          {startLocation && startLocation.floor === selectedFloor && startX != null && startY != null && (
            <g transform={`translate(${startX}, ${startY})`} pointerEvents="none">
              <circle r="20" fill="rgba(26, 115, 232, 0.22)" className="gm-pulse-ring" />
              <circle r="10" fill="#1a73e8" stroke="#ffffff" strokeWidth="3" />
            </g>
          )}

          {/* Destination Red Pin */}
          {selectedRoom && selectedRoom.floor === selectedFloor && destX != null && destY != null && (
            <g transform={`translate(${destX}, ${destY - 6})`} pointerEvents="none">
              <ellipse cx="0" cy="6" rx="10" ry="4" fill="rgba(0,0,0,0.22)" />
              <path
                d="M0,4 C-11,-10 -15,-18 -15,-25 A15,15 0 1,1 15,-25 C15,-18 11,-10 0,4 Z"
                fill="#ea4335"
                stroke="#ffffff"
                strokeWidth="2.5"
              />
              <circle cx="0" cy="-25" r="5.5" fill="#960a0a" />
            </g>
          )}

          {/* Animated Walking Character Moving Along Shortest Path */}
          {characterState && characterState.floor === selectedFloor && (
            <g transform={`translate(${characterState.x}, ${characterState.y})`} pointerEvents="none">
              {/* Double outer GPS pulse halo */}
              <circle r="30" fill="rgba(22, 163, 74, 0.16)" className="gm-pulse-ring" />
              <circle r="22" fill="rgba(22, 163, 74, 0.24)" />
              {/* Direction cone */}
              <g transform={`rotate(${characterState.angleDeg})`}>
                <polygon points="18,-7.5 32,0 18,7.5" fill="#16a34a" stroke="#ffffff" strokeWidth="1.6" />
              </g>
              {/* Character badge & modern walking pedestrian avatar */}
              <g className={isWalking ? 'gm-char-bob' : ''}>
                <circle r="18" fill="#16a34a" stroke="#ffffff" strokeWidth="3.5" />
                <circle cx="0" cy="-6.5" r="3.4" fill="#ffffff" />
                <path
                  d="M-5,7.5 L-1.8,1.5 L0.4,-1 L3,2 L5.2,7.5 M-4.5,2.2 L0,-1 L4.5,1.5"
                  fill="none"
                  stroke="#ffffff"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </g>
              {/* Character name & distance tag above character */}
              <g transform="translate(0, -39)">
                <rect x="-78" y="-12" width="156" height="22" rx="11" fill="#0f294a" stroke="#ffffff" strokeWidth="1.6" />
                <text y="3" textAnchor="middle" fontSize="11" fontWeight="700" fill="#ffffff">
                  akber naqcho · {walkDistanceM.toFixed(1)} meter
                </text>
              </g>
            </g>
          )}
        </svg>

        {/* Exact Blueprint Room Labels & Distance Pills from Building Floor Plans (1).html */}
        <div
          className={`exact-overlay-layer ${showAnnotations ? '' : 'hide-bp'}`}
          style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
          dangerouslySetInnerHTML={{ __html: floorPlan.overlayHtml }}
        />
      </div>

      {/* Top-Right Rooms List Toggle & Floor Switcher */}
      <div className="gm-overlay-ui" style={{ position: 'absolute', top: '14px', right: '72px', zIndex: 18, display: 'flex', gap: '8px' }}>
        <button
          type="button"
          onClick={() => setIndoorSidebarOpen(!indoorSidebarOpen)}
          style={{
            padding: '8px 12px',
            borderRadius: '10px',
            border: '1px solid #eadfd3',
            background: indoorSidebarOpen ? '#0f294a' : 'rgba(255,255,255,0.95)',
            color: indoorSidebarOpen ? '#ffffff' : '#0f294a',
            fontSize: '0.8rem',
            fontWeight: 700,
            cursor: 'pointer',
            boxShadow: '0 4px 12px rgba(15, 41, 74, 0.14)',
          }}
        >
          {indoorSidebarOpen ? 'Hide Floors Panel' : 'Rooms & Floors (1–8)'}
        </button>
      </div>

      {/* Right-Side Floor Switcher (Floors 1, 2, 3, 4, 5, 6, 7, 8) */}
      <div className="gm-floor-switcher gm-overlay-ui" role="group" aria-label="Floor switcher 1 to 8">
        <div className="gm-floor-switcher-title">Floor</div>
        {[1, 2, 3, 4, 5, 6, 7, 8].map(f => {
          const inRoute = routeFloors?.includes(f)
          const charHere = characterState?.floor === f
          return (
            <button
              key={f}
              className={`gm-floor-pill ${selectedFloor === f ? 'active' : ''} ${inRoute ? 'in-route' : ''}`}
              onClick={() => setSelectedFloor(f)}
              title={`Floor ${f}`}
            >
              {f}
              {charHere
                ? <span className="gm-route-dot" style={{ background: '#188038' }} />
                : inRoute && <span className="gm-route-dot" />
              }
            </button>
          )
        })}
      </div>

      {/* Bottom-Right Zoom & Map Tools */}
      <div className="map-controls gm-overlay-ui">
        <button className="map-control-btn" onClick={() => zoomAtCenter(1.25)} title="Zoom in (+)" aria-label="Zoom in"><ZoomInIcon /></button>
        <button className="map-control-btn" onClick={() => zoomAtCenter(0.8)} title="Zoom out (-)" aria-label="Zoom out"><ZoomOutIcon /></button>
        <button className="map-control-btn" onClick={fitToScreen} title="Fit floor plan (0)" aria-label="Fit floor plan"><FitIcon /></button>
        {startLocation && (
          <button className="map-control-btn" onClick={centerOnStart} title="Center on start (c)" aria-label="Center on start"><LocationIcon /></button>
        )}
        <button
          className={`map-control-btn ${showAnnotations ? 'active' : ''}`}
          onClick={() => setShowAnnotations(!showAnnotations)}
          title="Toggle blueprint distance badges"
          style={{ fontSize: '0.68rem', fontWeight: 700 }}
        >
          Dist
        </button>
      </div>

      {/* Bottom-Left Zoom Scale Pill (hidden while walk progress banner is shown) */}
      {!(characterState && !pickingMode) && (
        <div className="map-scale gm-overlay-ui">
          Floor {selectedFloor}/8 · Zoom {Math.round(mapTransform.scale * 100)}% · Click room or point to select
        </div>
      )}
    </div>
  )
}

function MapViewWrapper() {
  return (
    <ErrorBoundary fallback={(error, retry) => (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', padding: '20px', gap: '16px' }}>
        <h3>Map Error</h3>
        <p style={{ color: 'var(--color-text-muted)', margin: 0 }}>{error?.message || 'Failed to render map'}</p>
        <button onClick={retry} className="nav-btn primary">Retry</button>
      </div>
    )}>
      <Suspense fallback={<MapLoading message="Loading floor plan..." />}>
        <MapViewInner />
      </Suspense>
    </ErrorBoundary>
  )
}

export default MapViewWrapper
