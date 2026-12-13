import { useEffect, useMemo, useRef, useState } from 'react'
import { setOptions, importLibrary } from '@googlemaps/js-api-loader'
import {
  CAMPUS_CENTER,
  CAMPUS_BOUNDARY_LINES,
  OUTDOOR_LOCATIONS,
  findOutdoorShortestPath,
} from '../data/outdoorCampusData'
import { ALL_EXACT_ROOMS, useMapStore } from '../hooks/useMapStore'

const API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY

const TYPE_COLORS = {
  Blue: '#2563eb',
  Orange: '#ea580c',
  Green: '#16a34a',
}

const TEARDROP_SVG_PATH =
  'M12 2C7.58 2 4 5.58 4 10c0 5.75 7.1 11.45 7.4 11.68a1 1 0 0 0 1.2 0C12.9 21.45 20 15.75 20 10c0-4.42-3.58-8-8-8z'

function interpolateGps(route, walkedMeters) {
  if (!route?.pathNodes?.length) return null
  const first = route.pathNodes[0]
  if (route.pathNodes.length === 1 || walkedMeters <= 0) {
    return {
      lat: first.lat,
      lng: first.lng,
      walkedCoords: [{ lat: first.lat, lng: first.lng }],
      stepText: `Starting at ${first.name}`,
      done: route.totalDistanceM === 0,
    }
  }

  const walkedCoords = [{ lat: first.lat, lng: first.lng }]
  let acc = 0
  for (const seg of route.segments) {
    const segLen = Math.max(seg.distanceM, 1)
    if (walkedMeters <= acc + segLen) {
      const t = Math.min(1, Math.max(0, (walkedMeters - acc) / segLen))
      const curLat = seg.from.lat + (seg.to.lat - seg.from.lat) * t
      const curLng = seg.from.lng + (seg.to.lng - seg.from.lng) * t
      walkedCoords.push({ lat: curLat, lng: curLng })
      return {
        lat: curLat,
        lng: curLng,
        walkedCoords,
        stepText: `${seg.from.name} → ${seg.to.name} (${seg.distanceM} meter)`,
        done: false,
      }
    }
    walkedCoords.push({ lat: seg.to.lat, lng: seg.to.lng })
    acc += segLen
  }

  const last = route.pathNodes[route.pathNodes.length - 1]
  return {
    lat: last.lat,
    lng: last.lng,
    walkedCoords: route.pathNodes.map(n => ({ lat: n.lat, lng: n.lng })),
    stepText: `Arrived at ${last.name}!`,
    done: true,
  }
}

export default function OutdoorMap({ onSwitchToIndoor }) {
  const mapContainerRef = useRef(null)
  const mapInstanceRef = useRef(null)
  const campusBoundsRef = useRef(null)
  const markersRef = useRef([])
  const infoWindowRef = useRef(null)
  const routeHaloRef = useRef(null)
  const polylineRef = useRef(null)
  const walkedLineRef = useRef(null)
  const walkerMarkerRef = useRef(null)

  const setCombinedJourney = useMapStore(s => s.setCombinedJourney)
  const enterIndoorFromOutdoor = useMapStore(s => s.enterIndoorFromOutdoor)
  const indoorToOutdoor = useMapStore(s => s.indoorToOutdoor)
  const setIndoorToOutdoor = useMapStore(s => s.setIndoorToOutdoor)
  const clearIndoorToOutdoor = useMapStore(s => s.clearIndoorToOutdoor)

  const [startId, setStartId] = useState('OUT-02')
  const [endId, setEndId] = useState('OUT-17')
  const [indoorTargetId, setIndoorTargetId] = useState('')
  const [mapType, setMapType] = useState('hybrid')
  const [showList, setShowList] = useState(false)
  const [showAllPins, setShowAllPins] = useState(true)
  const [showAllLabels, setShowAllLabels] = useState(false)
  const [searchFilter, setSearchFilter] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('All')
  const [mapStatus, setMapStatus] = useState(API_KEY ? 'loading' : 'missing-key')
  const [mapError, setMapError] = useState('')

  // Outdoor walking animation state
  const [isWalking, setIsWalking] = useState(false)
  const [walkZoomHold, setWalkZoomHold] = useState(false)
  const [walkedM, setWalkedM] = useState(0)

  const route = useMemo(
    () => findOutdoorShortestPath(startId, endId),
    [startId, endId]
  )

  const selectedIndoorRoom = useMemo(
    () => ALL_EXACT_ROOMS.find(r => r.id === indoorTargetId) || null,
    [indoorTargetId]
  )

  // Keep combined journey synced when an indoor target room is chosen
  useEffect(() => {
    const startLoc = OUTDOOR_LOCATIONS.find(l => l.id === startId)
    if (selectedIndoorRoom && startLoc && route) {
      setCombinedJourney({
        outdoorStartId: startLoc.id,
        outdoorStartName: startLoc.name,
        outdoorDistM: route.totalDistanceM,
        outdoorWalkingMin: route.walkingTimeMin,
        indoorDestRoom: selectedIndoorRoom,
      })
    } else {
      setCombinedJourney(null)
    }
  }, [selectedIndoorRoom, startId, route, setCombinedJourney])

  const filteredLocations = useMemo(() => {
    const q = searchFilter.trim().toLowerCase()
    return OUTDOOR_LOCATIONS.filter(loc => {
      if (categoryFilter !== 'All' && loc.type !== categoryFilter) return false
      if (!q) return true
      return (
        loc.name.toLowerCase().includes(q) ||
        loc.category.toLowerCase().includes(q) ||
        (loc.mapPoint || '').toLowerCase().includes(q)
      )
    })
  }, [searchFilter, categoryFilter])

  useEffect(() => {
    setIsWalking(false)
    setWalkedM(0)
  }, [startId, endId])

  // Auto-start outdoor walk when arriving from Indoor Academic Block (Floor 2 Entrance)
  useEffect(() => {
    if (indoorToOutdoor?.autoStartOutdoor && indoorToOutdoor.outdoorDestId) {
      setIndoorTargetId('')
      setStartId('OUT-17')
      setEndId(indoorToOutdoor.outdoorDestId)
      setIndoorToOutdoor({ ...indoorToOutdoor, autoStartOutdoor: false })
      setTimeout(() => {
        setWalkedM(0)
        setIsWalking(true)
      }, 200)
    }
  }, [indoorToOutdoor, setIndoorToOutdoor])

  useEffect(() => {
    if (!API_KEY || !mapContainerRef.current) return
    let cancelled = false

    async function initMap() {
      try {
        setMapStatus('loading')
        setOptions({ key: API_KEY, v: 'weekly' })
        const { Map } = await importLibrary('maps')
        if (cancelled) return

        const map = new Map(mapContainerRef.current, {
          center: CAMPUS_CENTER,
          zoom: 17,
          mapTypeId: 'hybrid',
          mapTypeControl: false,
          streetViewControl: false,
          fullscreenControl: true,
          zoomControl: true,
        })
        mapInstanceRef.current = map
        infoWindowRef.current = new window.google.maps.InfoWindow()

        // Subtle dashed campus boundary from Google My Maps export
        CAMPUS_BOUNDARY_LINES.forEach((lineCoords) => {
          new window.google.maps.Polyline({
            path: lineCoords,
            geodesic: true,
            strokeColor: '#fbbf24',
            strokeOpacity: 0,
            icons: [{
              icon: {
                path: 'M 0,-1 0,1',
                strokeOpacity: 0.78,
                strokeWeight: 2.5,
                scale: 3,
              },
              offset: '0',
              repeat: '14px',
            }],
            map,
          })
        })

        const openLocationPopup = (loc, anchorMarker = null) => {
          const iw = infoWindowRef.current
          if (!iw) return
          const color = TYPE_COLORS[loc.type] || '#2563eb'
          const metaParts = []
          if (loc.plusCode) metaParts.push(`Plus Code: ${loc.plusCode}`)
          if (loc.contact) metaParts.push(`Contact: ${loc.contact}`)

          const container = document.createElement('div')
          container.style.cssText = 'font-family:Inter,Segoe UI,sans-serif;max-width:260px;padding:4px 2px;'
          container.innerHTML = `
            <div style="display:inline-block;padding:2px 8px;border-radius:999px;font-size:10px;font-weight:700;background:${color}18;color:${color};text-transform:uppercase;margin-bottom:5px">${loc.category}</div>
            <div style="font-size:14px;font-weight:700;color:#0f172a;margin-bottom:4px">${loc.name}</div>
            ${loc.description ? `<div style="font-size:12px;color:#475569;margin-bottom:6px;line-height:1.4">${loc.description}</div>` : ''}
            ${metaParts.length ? `<div style="font-size:11px;color:#1e3a5f;font-weight:600;margin-bottom:8px">${metaParts.join(' · ')}</div>` : ''}
            <div style="display:flex;gap:6px;flex-wrap:wrap">
              <button id="iw-start" style="padding:6px 10px;border-radius:7px;border:1px solid #bfdbfe;background:#eff6ff;color:#1d4ed8;font-weight:600;font-size:12px;cursor:pointer">Set Start</button>
              <button id="iw-dest" style="padding:6px 10px;border-radius:7px;border:none;background:#2563eb;color:#fff;font-weight:600;font-size:12px;cursor:pointer">Navigate Here</button>
              ${loc.indoorLink && onSwitchToIndoor ? `<button id="iw-indoor" style="padding:6px 10px;border-radius:7px;border:none;background:#0f294a;color:#fff;font-weight:600;font-size:12px;cursor:pointer;width:100%">Enter Floors 1–8 Indoor Map →</button>` : ''}
            </div>
          `
          if (anchorMarker) {
            iw.setContent(container)
            iw.open(map, anchorMarker)
          } else {
            iw.setPosition({ lat: loc.lat, lng: loc.lng })
            iw.setContent(container)
            iw.open(map)
          }
          window.google.maps.event.addListenerOnce(iw, 'domready', () => {
            const sBtn = document.getElementById('iw-start')
            const dBtn = document.getElementById('iw-dest')
            const iBtn = document.getElementById('iw-indoor')
            if (sBtn) sBtn.onclick = () => { setStartId(loc.id); iw.close() }
            if (dBtn) dBtn.onclick = () => { setEndId(loc.id); iw.close() }
            if (iBtn && onSwitchToIndoor) iBtn.onclick = () => { iw.close(); onSwitchToIndoor() }
          })
        }

        const bounds = new window.google.maps.LatLngBounds()
        markersRef.current.forEach(m => m.setMap(null))
        markersRef.current = OUTDOOR_LOCATIONS.map((loc, idx) => {
          const color = TYPE_COLORS[loc.type] || '#2563eb'
          bounds.extend({ lat: loc.lat, lng: loc.lng })

          const marker = new window.google.maps.Marker({
            position: { lat: loc.lat, lng: loc.lng },
            map,
            title: `${loc.name} (${loc.category})`,
            icon: {
              path: window.google.maps.SymbolPath.CIRCLE,
              scale: 8.5,
              fillColor: color,
              fillOpacity: 0.96,
              strokeColor: '#ffffff',
              strokeWeight: 2,
              labelOrigin: new window.google.maps.Point(0, 2.3),
            },
            label: null,
            zIndex: 10 + idx,
          })
          marker._loc = loc
          marker.addListener('click', () => openLocationPopup(loc, marker))
          return marker
        })

        // Snap clicks near Google native POIs to our campus landmarks
        map.addListener('click', (event) => {
          if (!event?.latLng) return
          const clickLat = event.latLng.lat()
          const clickLng = event.latLng.lng()
          let nearest = null
          let bestDist = Infinity
          for (const loc of OUTDOOR_LOCATIONS) {
            const d = Math.hypot(loc.lat - clickLat, loc.lng - clickLng)
            if (d < bestDist) {
              bestDist = d
              nearest = loc
            }
          }
          if (nearest && bestDist < 0.00045) {
            if (event.placeId) event.stop()
            openLocationPopup(nearest)
          }
        })

        campusBoundsRef.current = bounds
        map.fitBounds(bounds, 45)
        setMapStatus('ready')
      } catch (err) {
        if (!cancelled) {
          setMapError(err?.message || 'Failed to load Google Maps')
          setMapStatus('error')
        }
      }
    }

    initMap()
    return () => {
      cancelled = true
    }
  }, [onSwitchToIndoor])

  // Sync teardrop pins, Start/Destination highlights & clean labels
  useEffect(() => {
    if (mapStatus !== 'ready' || !window.google?.maps || !mapInstanceRef.current) return
    const map = mapInstanceRef.current
    markersRef.current.forEach((marker, idx) => {
      const loc = marker._loc
      if (!loc) return
      const isStart = loc.id === startId
      const isDest = loc.id === endId
      const matchesFilter = categoryFilter === 'All' || loc.type === categoryFilter
      const shouldShow = isStart || isDest || (showAllPins && matchesFilter)
      marker.setMap(shouldShow ? map : null)
      if (!shouldShow) return

      const color = isStart ? '#2563eb' : isDest ? '#dc2626' : (TYPE_COLORS[loc.type] || '#2563eb')

      marker.setIcon({
        path: window.google.maps.SymbolPath.CIRCLE,
        scale: isStart || isDest ? 11 : 8,
        fillColor: color,
        fillOpacity: 0.98,
        strokeColor: '#ffffff',
        strokeWeight: isStart || isDest ? 3 : 2,
        labelOrigin: new window.google.maps.Point(0, isStart || isDest ? 2.1 : 2.3),
      })
      marker.setZIndex(isStart || isDest ? 500 : 10 + idx)

      if (isStart || isDest || showAllLabels) {
        const prefix = isStart ? 'START: ' : isDest ? 'DEST: ' : ''
        const text = `${prefix}${loc.name.length > 20 ? `${loc.name.slice(0, 18)}…` : loc.name}`
        marker.setLabel({
          text,
          color: '#ffffff',
          fontSize: '11px',
          fontWeight: '700',
          className: isDest ? 'gm-campus-marker-label dest' : isStart ? 'gm-campus-marker-label start' : 'gm-campus-marker-label',
        })
      } else {
        marker.setLabel(null)
      }
    })
  }, [mapStatus, startId, endId, showAllPins, showAllLabels, categoryFilter])

  // Sync satellite/roadmap toggle
  useEffect(() => {
    if (mapInstanceRef.current) {
      mapInstanceRef.current.setMapTypeId(mapType)
    }
  }, [mapType])

  // Draw glowing double-layer route polyline with directional chevron arrows
  useEffect(() => {
    if (mapStatus !== 'ready' || !mapInstanceRef.current || !window.google?.maps) return
    if (routeHaloRef.current) {
      routeHaloRef.current.setMap(null)
      routeHaloRef.current = null
    }
    if (polylineRef.current) {
      polylineRef.current.setMap(null)
      polylineRef.current = null
    }
    if (route?.coordinates?.length > 1) {
      routeHaloRef.current = new window.google.maps.Polyline({
        path: route.coordinates,
        geodesic: true,
        strokeColor: '#ffffff',
        strokeOpacity: 0.9,
        strokeWeight: 9,
        zIndex: 48,
        map: mapInstanceRef.current,
      })

      polylineRef.current = new window.google.maps.Polyline({
        path: route.coordinates,
        geodesic: true,
        strokeColor: '#2563eb',
        strokeOpacity: 0.96,
        strokeWeight: 5,
        zIndex: 50,
        icons: [{
          icon: {
            path: window.google.maps.SymbolPath.FORWARD_CLOSED_ARROW,
            scale: 3,
            strokeColor: '#ffffff',
            fillColor: '#1d4ed8',
            fillOpacity: 1,
            strokeWeight: 1.5,
          },
          offset: '30px',
          repeat: '65px',
        }],
        map: mapInstanceRef.current,
      })
    }
  }, [mapStatus, route])

  // Step 1: When walking starts from beginning, pause ~1s zoomed closely on akber naqcho first
  useEffect(() => {
    if (!isWalking) {
      setWalkZoomHold(false)
      return
    }
    if (walkedM === 0 && mapStatus === 'ready' && mapInstanceRef.current && route?.pathNodes?.[0]) {
      const startPt = { lat: route.pathNodes[0].lat, lng: route.pathNodes[0].lng }
      const map = mapInstanceRef.current
      map.setCenter(startPt)
      map.setZoom(19)
      setWalkZoomHold(true)
      const timer = setTimeout(() => setWalkZoomHold(false), 950)
      return () => clearTimeout(timer)
    }
  }, [isWalking, mapStatus, route])

  // Step 2: Animate outdoor walking character after close-zoom hold completes
  useEffect(() => {
    if (!isWalking || walkZoomHold || !route?.totalDistanceM) return
    let rafId = null
    let lastTs = null
    const speedMps = 11 // smooth readable pace for outdoor campus walk

    const tick = (ts) => {
      if (lastTs == null) lastTs = ts
      const dt = Math.min(0.1, (ts - lastTs) / 1000)
      lastTs = ts

      setWalkedM(prev => {
        const next = prev + speedMps * dt
        if (next >= route.totalDistanceM) {
          setIsWalking(false)
          if (selectedIndoorRoom && endId === 'OUT-17') {
            setTimeout(() => {
              enterIndoorFromOutdoor(selectedIndoorRoom)
            }, 450)
          }
          return route.totalDistanceM
        }
        return next
      })
      rafId = requestAnimationFrame(tick)
    }

    rafId = requestAnimationFrame(tick)
    return () => {
      if (rafId) cancelAnimationFrame(rafId)
    }
  }, [isWalking, walkZoomHold, route, selectedIndoorRoom, endId, enterIndoorFromOutdoor])

  const walkerState = useMemo(() => interpolateGps(route, walkedM), [route, walkedM])

  useEffect(() => {
    if (mapStatus !== 'ready' || !mapInstanceRef.current || !window.google?.maps) return

    if (!walkerState || (!isWalking && walkedM === 0)) {
      if (walkerMarkerRef.current) {
        walkerMarkerRef.current.setMap(null)
        walkerMarkerRef.current = null
      }
      if (walkedLineRef.current) {
        walkedLineRef.current.setMap(null)
        walkedLineRef.current = null
      }
      return
    }

    const pos = { lat: walkerState.lat, lng: walkerState.lng }
    const walkerLabelText = walkZoomHold
      ? '🚶 akber naqcho · Ready'
      : `🚶 akber naqcho · ${Math.round(walkedM)} meter`

    if (!walkerMarkerRef.current) {
      walkerMarkerRef.current = new window.google.maps.Marker({
        position: pos,
        map: mapInstanceRef.current,
        title: 'akber naqcho',
        zIndex: 999,
        icon: {
          path: window.google.maps.SymbolPath.CIRCLE,
          scale: 12,
          fillColor: '#16a34a',
          fillOpacity: 1,
          strokeColor: '#ffffff',
          strokeWeight: 3.5,
          labelOrigin: new window.google.maps.Point(0, -2.1),
        },
        label: {
          text: walkerLabelText,
          color: '#ffffff',
          fontSize: '11px',
          fontWeight: '700',
          className: 'gm-campus-marker-label walker',
        },
      })
    } else {
      walkerMarkerRef.current.setPosition(pos)
      walkerMarkerRef.current.setLabel({
        text: walkerLabelText,
        color: '#ffffff',
        fontSize: '11px',
        fontWeight: '700',
        className: 'gm-campus-marker-label walker',
      })
    }

    // Draw moving green traveled path trail behind akber naqcho
    if (walkerState.walkedCoords?.length > 1) {
      if (!walkedLineRef.current) {
        walkedLineRef.current = new window.google.maps.Polyline({
          path: walkerState.walkedCoords,
          geodesic: true,
          strokeColor: '#16a34a',
          strokeOpacity: 0.98,
          strokeWeight: 6,
          zIndex: 62,
          map: mapInstanceRef.current,
        })
      } else {
        walkedLineRef.current.setPath(walkerState.walkedCoords)
      }
    }

    // Smooth edge-only camera panning so character walks cleanly across the map without jitter
    if (isWalking && !walkZoomHold) {
      const bounds = mapInstanceRef.current.getBounds()
      if (bounds) {
        const ne = bounds.getNorthEast()
        const sw = bounds.getSouthWest()
        const latMargin = (ne.lat() - sw.lat()) * 0.22
        const lngMargin = (ne.lng() - sw.lng()) * 0.22
        const inSafeZone =
          pos.lat <= ne.lat() - latMargin &&
          pos.lat >= sw.lat() + latMargin &&
          pos.lng <= ne.lng() - lngMargin &&
          pos.lng >= sw.lng() + lngMargin
        if (!inSafeZone) {
          mapInstanceRef.current.panTo(pos)
        }
      }
    }
  }, [mapStatus, walkerState, isWalking, walkZoomHold, walkedM])

  const focusLocation = (loc) => {
    setEndId(loc.id)
    if (mapInstanceRef.current) {
      mapInstanceRef.current.panTo({ lat: loc.lat, lng: loc.lng })
      mapInstanceRef.current.setZoom(18)
    }
  }

  const handleClearMap = () => {
    setIsWalking(false)
    setWalkZoomHold(false)
    setWalkedM(0)
    setStartId('')
    setEndId('')
    setIndoorTargetId('')
    setSearchFilter('')
    setCategoryFilter('All')
    setCombinedJourney(null)
    clearIndoorToOutdoor()
    if (infoWindowRef.current) infoWindowRef.current.close()
    if (mapInstanceRef.current && campusBoundsRef.current) {
      mapInstanceRef.current.fitBounds(campusBoundsRef.current, 45)
    }
  }

  const destLoc = useMemo(() => OUTDOOR_LOCATIONS.find(l => l.id === endId), [endId])

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', background: '#0f172a', display: 'flex', minHeight: 0 }}>
      <style>{`
        .gm-campus-marker-label {
          background: rgba(15, 23, 42, 0.88);
          backdrop-filter: blur(6px);
          padding: 3px 8px;
          border-radius: 6px;
          text-shadow: none;
          border: 1px solid rgba(255,255,255,0.35);
          box-shadow: 0 4px 10px rgba(0,0,0,0.28);
        }
        .gm-campus-marker-label.start {
          background: linear-gradient(135deg, #2563eb, #1d4ed8);
          border-color: #ffffff;
        }
        .gm-campus-marker-label.dest {
          background: linear-gradient(135deg, #ef4444, #dc2626);
          border-color: #ffffff;
        }
        .gm-campus-marker-label.walker {
          background: linear-gradient(135deg, #16a34a, #15803d);
          border-color: #ffffff;
        }
      `}</style>

      {/* Modern Filterable Campus Landmarks Sidebar */}
      {showList && (
        <aside style={{
          width: '295px',
          background: '#ffffff',
          borderRight: '1px solid #e2e8f0',
          display: 'flex',
          flexDirection: 'column',
          zIndex: 8,
          boxShadow: '4px 0 20px rgba(15, 23, 42, 0.06)'
        }}>
          <div style={{ padding: '12px 12px 10px 12px', borderBottom: '1px solid #f1f5f9' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
              <span style={{ fontSize: '0.76rem', fontWeight: 700, color: '#1e3a5f', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                Campus Points ({filteredLocations.length}/{OUTDOOR_LOCATIONS.length})
              </span>
              <button
                type="button"
                onClick={() => setShowList(false)}
                style={{ border: 'none', background: '#f1f5f9', borderRadius: '6px', padding: '2px 8px', fontSize: '0.75rem', cursor: 'pointer', color: '#475569' }}
              >
                Hide
              </button>
            </div>

            <input
              type="search"
              value={searchFilter}
              onChange={(e) => setSearchFilter(e.target.value)}
              placeholder="Search gate, hostel, futsal, block..."
              style={{
                width: '100%',
                padding: '7px 10px',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                fontSize: '0.82rem',
                marginBottom: '8px',
                outline: 'none'
              }}
            />

            <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
              {[
                { key: 'All', label: 'All', dot: '#64748b' },
                { key: 'Blue', label: 'Buildings', dot: '#2563eb' },
                { key: 'Orange', label: 'Hostels/Mess', dot: '#ea580c' },
                { key: 'Green', label: 'Sports/Parks', dot: '#16a34a' },
              ].map(chip => {
                const active = categoryFilter === chip.key
                return (
                  <button
                    key={chip.key}
                    type="button"
                    onClick={() => setCategoryFilter(chip.key)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      padding: '4px 8px',
                      borderRadius: '999px',
                      border: active ? '1px solid #1e3a5f' : '1px solid #e2e8f0',
                      background: active ? '#1e3a5f' : '#f8fafc',
                      color: active ? '#ffffff' : '#334155',
                      fontSize: '0.72rem',
                      fontWeight: 600,
                      cursor: 'pointer'
                    }}
                  >
                    <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: active ? '#ffffff' : chip.dot }} />
                    {chip.label}
                  </button>
                )
              })}
            </div>
          </div>

          <div style={{ flex: 1, overflowY: 'auto', padding: '8px 10px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {filteredLocations.map(loc => {
              const color = TYPE_COLORS[loc.type] || '#2563eb'
              const isStart = loc.id === startId
              const isEnd = loc.id === endId
              return (
                <div
                  key={loc.id}
                  onClick={() => focusLocation(loc)}
                  style={{
                    padding: '9px 10px',
                    borderRadius: '10px',
                    border: isEnd ? '1.5px solid #dc2626' : isStart ? '1.5px solid #2563eb' : '1px solid #e2e8f0',
                    background: isEnd ? '#fef2f2' : isStart ? '#eff6ff' : '#ffffff',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '8px',
                    transition: 'transform 0.12s ease, box-shadow 0.12s ease',
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <span style={{ width: '9px', height: '9px', borderRadius: '50%', background: color, flexShrink: 0 }} />
                      <span style={{ fontSize: '0.82rem', fontWeight: 600, color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {loc.name}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.71rem', color: '#64748b', marginLeft: '15px', marginTop: '2px' }}>
                      {loc.category}{isStart ? ' · START' : isEnd ? ' · DEST' : ''}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      setStartId(loc.id)
                    }}
                    title="Set as Start"
                    style={{
                      padding: '4px 8px',
                      fontSize: '0.7rem',
                      fontWeight: 600,
                      borderRadius: '6px',
                      border: '1px solid #cbd5e1',
                      background: isStart ? '#2563eb' : '#f8fafc',
                      color: isStart ? '#ffffff' : '#334155',
                      cursor: 'pointer',
                      flexShrink: 0
                    }}
                  >
                    Start
                  </button>
                </div>
              )
            })}
          </div>
        </aside>
      )}

      {/* Full-Height Satellite Map Canvas + Glassmorphic Floating Controls */}
      <div style={{ position: 'relative', flex: 1 }}>
        {/* Compact Single-Row Floating Route & Controls Pill */}
        <div style={{
          position: 'absolute',
          top: '10px',
          left: '10px',
          right: '60px',
          zIndex: 15,
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: '6px',
          padding: '6px 10px',
          background: 'rgba(255, 255, 255, 0.94)',
          backdropFilter: 'blur(12px)',
          borderRadius: '12px',
          border: '1px solid rgba(234, 223, 211, 0.95)',
          boxShadow: '0 8px 22px rgba(15, 41, 74, 0.16)',
        }}>
          {!showList && (
            <button
              type="button"
              onClick={() => setShowList(true)}
              style={{
                padding: '5px 9px',
                borderRadius: '8px',
                border: '1px solid #eadfd3',
                background: '#faf7f2',
                color: '#0f294a',
                fontSize: '0.75rem',
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              Points ({OUTDOOR_LOCATIONS.length})
            </button>
          )}

          <label style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.76rem', fontWeight: 700, color: '#334155' }}>
            <span style={{ color: '#2563eb' }}>From</span>
            <select value={startId} onChange={e => setStartId(e.target.value)} style={{ padding: '4px 6px', borderRadius: '7px', border: '1px solid #cbd5e1', maxWidth: '142px', fontSize: '0.76rem', background: '#ffffff' }}>
              <option value="">Pick start…</option>
              {OUTDOOR_LOCATIONS.map(l => (
                <option key={l.id} value={l.id}>{l.name}</option>
              ))}
            </select>
          </label>

          <button
            type="button"
            onClick={() => {
              const prevStart = startId
              setStartId(endId)
              setEndId(prevStart)
            }}
            title="Swap Start and Destination"
            style={{ padding: '4px 7px', borderRadius: '7px', border: '1px solid #cbd5e1', background: '#f8fafc', cursor: 'pointer', fontWeight: 700, fontSize: '0.75rem', color: '#334155' }}
          >
            ⇄
          </button>

          <label style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.76rem', fontWeight: 700, color: '#334155' }}>
            <span style={{ color: '#dc2626' }}>To</span>
            <select value={endId} onChange={e => { setEndId(e.target.value); if (e.target.value !== 'OUT-17') setIndoorTargetId('') }} style={{ padding: '4px 6px', borderRadius: '7px', border: '1px solid #eadfd3', maxWidth: '142px', fontSize: '0.76rem', background: '#ffffff' }}>
              <option value="">Pick destination…</option>
              {OUTDOOR_LOCATIONS.map(l => (
                <option key={l.id} value={l.id}>{l.name}</option>
              ))}
            </select>
          </label>

          <label style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.75rem', fontWeight: 700, color: '#0f294a' }}>
            <span style={{ color: '#ea580c' }}>+Room</span>
            <select
              value={indoorTargetId}
              onChange={(e) => {
                const val = e.target.value
                setIndoorTargetId(val)
                if (val) {
                  const academicNode = OUTDOOR_LOCATIONS.find(l => l.indoorLink)
                  if (academicNode) setEndId(academicNode.id)
                }
              }}
              style={{ padding: '4px 6px', borderRadius: '7px', border: '1px solid #fed7aa', maxWidth: '132px', fontSize: '0.75rem', background: '#fff7ed', color: '#0f294a' }}
              title="Connect outdoor walk seamlessly to any indoor room (Floors 1–8)"
            >
              <option value="">Outdoor only</option>
              {ALL_EXACT_ROOMS.map(r => (
                <option key={r.id} value={r.id}>F{r.floor}: {r.name}</option>
              ))}
            </select>
          </label>

          {route && (
            <div style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              padding: '4px 9px',
              borderRadius: '999px',
              background: '#eff6ff',
              border: '1px solid #bfdbfe',
              color: '#1d4ed8',
              fontSize: '0.75rem',
              fontWeight: 700
            }}>
              <span>{route.totalDistanceM} meter</span>
              <span>·</span>
              <span>~{route.walkingTimeMin} min</span>
            </div>
          )}

          <button
            type="button"
            disabled={!route || route.totalDistanceM === 0}
            onClick={() => {
              if (!route || route.totalDistanceM === 0) return
              if (isWalking) {
                setIsWalking(false)
              } else {
                if (walkedM >= route.totalDistanceM) setWalkedM(0)
                setIsWalking(true)
              }
            }}
            style={{
              padding: '5px 11px',
              borderRadius: '8px',
              border: 'none',
              background: !route || route.totalDistanceM === 0
                ? '#cbd5e1'
                : isWalking
                  ? '#d97706'
                  : 'linear-gradient(135deg, #16a34a, #15803d)',
              color: '#ffffff',
              fontSize: '0.76rem',
              fontWeight: 700,
              cursor: !route || route.totalDistanceM === 0 ? 'not-allowed' : 'pointer',
              boxShadow: route && route.totalDistanceM > 0 ? '0 2px 8px rgba(22, 163, 74, 0.3)' : 'none'
            }}
          >
            {isWalking ? 'Pause' : walkedM > 0 && walkedM >= (route?.totalDistanceM || 0) ? 'Replay' : 'Start Walk'}
          </button>

          <button
            type="button"
            onClick={handleClearMap}
            title="Clear route, reset walker & zoom out to all campus points"
            style={{
              padding: '5px 9px',
              borderRadius: '8px',
              border: '1px solid #fecaca',
              background: '#fef2f2',
              color: '#b91c1c',
              fontSize: '0.75rem',
              fontWeight: 700,
              cursor: 'pointer'
            }}
          >
            Clear
          </button>

          {(destLoc?.indoorLink || selectedIndoorRoom) && onSwitchToIndoor && (
            <button
              type="button"
              onClick={() => selectedIndoorRoom ? enterIndoorFromOutdoor(selectedIndoorRoom) : onSwitchToIndoor()}
              style={{
                marginLeft: 'auto',
                padding: '5px 10px',
                borderRadius: '8px',
                border: 'none',
                background: 'linear-gradient(135deg, #ff6b4a, #ea580c)',
                color: '#ffffff',
                fontSize: '0.75rem',
                fontWeight: 700,
                cursor: 'pointer',
                boxShadow: '0 2px 8px rgba(234, 88, 12, 0.3)'
              }}
            >
              {selectedIndoorRoom
                ? `Continue → F${selectedIndoorRoom.floor}`
                : 'Enter Floors 1–8 →'}
            </button>
          )}
        </div>

        {/* Compact Bottom-Left Map View Switcher (keeps top bar slim so Satellite map fills screen) */}
        <div style={{
          position: 'absolute',
          left: '12px',
          bottom: '22px',
          zIndex: 15,
          display: 'flex',
          gap: '6px',
          padding: '5px 7px',
          background: 'rgba(255,255,255,0.92)',
          backdropFilter: 'blur(8px)',
          borderRadius: '10px',
          border: '1px solid #eadfd3',
          boxShadow: '0 4px 14px rgba(15, 41, 74, 0.16)',
        }}>
          <button
            type="button"
            onClick={() => setMapType(m => (m === 'hybrid' ? 'roadmap' : 'hybrid'))}
            style={{
              padding: '4px 8px',
              borderRadius: '6px',
              border: '1px solid #cbd5e1',
              background: '#f8fafc',
              color: '#0f172a',
              fontSize: '0.72rem',
              fontWeight: 700,
              cursor: 'pointer'
            }}
          >
            {mapType === 'hybrid' ? 'Road' : 'Satellite'}
          </button>
          <button
            type="button"
            onClick={() => setShowAllPins(p => !p)}
            style={{
              padding: '4px 8px',
              borderRadius: '6px',
              border: '1px solid #cbd5e1',
              background: showAllPins ? '#eff6ff' : '#f8fafc',
              color: showAllPins ? '#1d4ed8' : '#0f172a',
              fontSize: '0.72rem',
              fontWeight: 700,
              cursor: 'pointer'
            }}
          >
            {showAllPins ? 'Pins: All' : 'Pins: Route'}
          </button>
          {showAllPins && (
            <button
              type="button"
              onClick={() => setShowAllLabels(l => !l)}
              style={{
                padding: '4px 8px',
                borderRadius: '6px',
                border: '1px solid #cbd5e1',
                background: showAllLabels ? '#eff6ff' : '#f8fafc',
                color: showAllLabels ? '#1d4ed8' : '#0f172a',
                fontSize: '0.72rem',
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              {showAllLabels ? 'Labels: All' : 'Labels: Clean'}
            </button>
          )}
        </div>

        {API_KEY && mapStatus !== 'error' ? (
          <div ref={mapContainerRef} style={{ width: '100%', height: '100%' }} />
        ) : (
          <div style={{
            maxWidth: '640px',
            margin: '96px auto 0 auto',
            padding: '24px',
            background: '#ffffff',
            borderRadius: '14px',
            border: '1px solid #cbd5e1',
            boxShadow: '0 8px 24px rgba(15, 23, 42, 0.08)'
          }}>
            <h3 style={{ margin: '0 0 8px 0', color: '#1e3a5f' }}>
              {mapStatus === 'error' ? 'Google Maps failed to load' : 'Google Maps API Key Required'}
            </h3>
            <p style={{ margin: '0 0 12px 0', color: '#475569', fontSize: '0.9rem' }}>
              {mapStatus === 'error' ? mapError : 'Add VITE_GOOGLE_MAPS_API_KEY in .env to render the satellite map.'}
            </p>
            {route && (
              <div style={{ padding: '12px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '0.86rem' }}>
                <strong>Dijkstra Route Preview:</strong>{' '}
                {route.pathNodes.map(n => n.name).join(' → ')} ({route.totalDistanceM} m · ~{route.walkingTimeMin} min)
              </div>
            )}
          </div>
        )}

        {/* Live Outdoor Walk Banner */}
        {walkerState && (isWalking || walkedM > 0) && (
          <div style={{
            position: 'absolute',
            left: '50%',
            bottom: '18px',
            transform: 'translateX(-50%)',
            background: 'rgba(255,255,255,0.95)',
            backdropFilter: 'blur(10px)',
            border: '1px solid #cbd5e1',
            borderRadius: '14px',
            padding: '10px 16px',
            boxShadow: '0 10px 26px rgba(15, 23, 42, 0.24)',
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            zIndex: 20,
            fontSize: '0.84rem',
            fontWeight: 600
          }}>
            <span style={{ color: '#15803d' }}>🚶 akber naqcho · {walkerState.stepText}</span>
            <span style={{ padding: '2px 8px', borderRadius: '999px', background: '#eff6ff', color: '#1d4ed8', fontWeight: 700 }}>
              {Math.round(walkedM)} / {route?.totalDistanceM || 0} meter
              {indoorToOutdoor ? ` (Total ${(indoorToOutdoor.indoorDistM + (route?.totalDistanceM || 0)).toFixed(0)} meter)` : ''}
            </span>
            {indoorToOutdoor && (
              <button
                type="button"
                onClick={clearIndoorToOutdoor}
                style={{ border: 'none', background: 'transparent', color: '#64748b', cursor: 'pointer', fontWeight: 700 }}
                title="Clear combined label"
              >
                ×
              </button>
            )}
            {walkerState.done && selectedIndoorRoom && (
              <button
                type="button"
                onClick={() => enterIndoorFromOutdoor(selectedIndoorRoom)}
                style={{ padding: '5px 10px', borderRadius: '8px', border: 'none', background: 'linear-gradient(135deg, #ff6b4a, #ea580c)', color: '#fff', cursor: 'pointer', fontSize: '0.78rem', fontWeight: 700 }}
              >
                Walk Inside to F{selectedIndoorRoom.floor} →
              </button>
            )}
            <button
              type="button"
              onClick={() => { setIsWalking(false); setWalkedM(0) }}
              style={{ padding: '4px 10px', borderRadius: '7px', border: '1px solid #cbd5e1', background: '#f8fafc', cursor: 'pointer', fontSize: '0.78rem', fontWeight: 600 }}
            >
              Reset
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
