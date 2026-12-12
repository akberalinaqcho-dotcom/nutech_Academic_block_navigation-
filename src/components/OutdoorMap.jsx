import { useEffect, useMemo, useRef, useState } from 'react'
import { setOptions, importLibrary } from '@googlemaps/js-api-loader'
import {
  CAMPUS_CENTER,
  OUTDOOR_LOCATIONS,
  findOutdoorShortestPath,
} from '../data/outdoorCampusData'

const API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY

export default function OutdoorMap({ onSwitchToIndoor }) {
  const mapContainerRef = useRef(null)
  const mapInstanceRef = useRef(null)
  const markersRef = useRef([])
  const polylineRef = useRef(null)

  const [startId, setStartId] = useState('OUT-1')
  const [endId, setEndId] = useState('OUT-2')
  const [mapStatus, setMapStatus] = useState(API_KEY ? 'loading' : 'missing-key')
  const [mapError, setMapError] = useState('')

  const route = useMemo(
    () => findOutdoorShortestPath(startId, endId),
    [startId, endId]
  )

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
          mapTypeControl: true,
          streetViewControl: false,
        })
        mapInstanceRef.current = map

        // Clear old markers
        markersRef.current.forEach(m => m.setMap(null))
        markersRef.current = OUTDOOR_LOCATIONS.map(loc => {
          const marker = new window.google.maps.Marker({
            position: { lat: loc.lat, lng: loc.lng },
            map,
            title: `${loc.name} (${loc.type})`,
            label: loc.id.replace('OUT-', ''),
          })
          marker.addListener('click', () => {
            setEndId(loc.id)
          })
          return marker
        })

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
  }, [])

  useEffect(() => {
    if (mapStatus !== 'ready' || !mapInstanceRef.current || !window.google?.maps) return
    if (polylineRef.current) {
      polylineRef.current.setMap(null)
      polylineRef.current = null
    }
    if (route?.coordinates?.length) {
      polylineRef.current = new window.google.maps.Polyline({
        path: route.coordinates,
        geodesic: true,
        strokeColor: '#2563eb',
        strokeOpacity: 0.95,
        strokeWeight: 5,
        map: mapInstanceRef.current,
      })
    }
  }, [mapStatus, route])

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', background: '#f1f5f9', display: 'flex', flexDirection: 'column' }}>
      {/* Top Controls Bar */}
      <div style={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: '10px',
        padding: '12px 16px',
        background: '#ffffff',
        borderBottom: '1px solid #e2e8f0',
        zIndex: 10
      }}>
        <strong style={{ color: '#1e3a5f', fontSize: '0.95rem' }}>Outdoor Campus Navigation (Google Maps)</strong>

        <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.85rem' }}>
          <span>Start:</span>
          <select value={startId} onChange={e => setStartId(e.target.value)} style={{ padding: '6px 8px', borderRadius: '6px', border: '1px solid #cbd5e1' }}>
            {OUTDOOR_LOCATIONS.map(l => (
              <option key={l.id} value={l.id}>{l.name}</option>
            ))}
          </select>
        </label>

        <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.85rem' }}>
          <span>Destination:</span>
          <select value={endId} onChange={e => setEndId(e.target.value)} style={{ padding: '6px 8px', borderRadius: '6px', border: '1px solid #cbd5e1' }}>
            {OUTDOOR_LOCATIONS.map(l => (
              <option key={l.id} value={l.id}>{l.name}</option>
            ))}
          </select>
        </label>

        {route && (
          <div style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '10px',
            padding: '5px 12px',
            borderRadius: '999px',
            background: '#eff6ff',
            color: '#1d4ed8',
            fontSize: '0.84rem',
            fontWeight: 700
          }}>
            <span>{route.totalDistanceM} m</span>
            <span>·</span>
            <span>~{route.walkingTimeMin} min walk</span>
          </div>
        )}

        {onSwitchToIndoor && (
          <button
            onClick={onSwitchToIndoor}
            style={{
              marginLeft: 'auto',
              padding: '6px 12px',
              borderRadius: '8px',
              border: '1px solid #1e3a5f',
              background: '#1e3a5f',
              color: '#ffffff',
              fontSize: '0.82rem',
              fontWeight: 600,
              cursor: 'pointer'
            }}
          >
            Enter Academic Block (Floors 1–8)
          </button>
        )}
      </div>

      {/* Map Canvas or Setup Card */}
      <div style={{ position: 'relative', flex: 1 }}>
        {API_KEY && mapStatus !== 'error' ? (
          <div ref={mapContainerRef} style={{ width: '100%', height: '100%' }} />
        ) : (
          <div style={{
            maxWidth: '640px',
            margin: '36px auto',
            padding: '24px',
            background: '#ffffff',
            borderRadius: '14px',
            border: '1px solid #cbd5e1',
            boxShadow: '0 8px 24px rgba(15, 23, 42, 0.08)'
          }}>
            <h3 style={{ margin: '0 0 8px 0', color: '#1e3a5f' }}>
              {mapStatus === 'error' ? 'Google Maps failed to load' : 'Google Maps API Key Required for Outdoor View'}
            </h3>
            <p style={{ margin: '0 0 12px 0', color: '#475569', fontSize: '0.9rem', lineHeight: 1.5 }}>
              {mapStatus === 'error'
                ? mapError
                : 'Your 8-floor Indoor Map works without an API key. To render the live Google Map outdoors:'}
            </p>
            <ol style={{ margin: '0 0 14px 0', paddingLeft: '20px', color: '#334155', fontSize: '0.88rem', lineHeight: 1.6 }}>
              <li>Create a <code>.env</code> file in the project root (copy <code>.env.example</code>).</li>
              <li>Add <code>VITE_GOOGLE_MAPS_API_KEY=YOUR_API_KEY</code> (from Google Cloud Console → Maps JavaScript API).</li>
              <li>Restart <code>npm run dev</code>.</li>
            </ol>

            {route && (
              <div style={{ padding: '12px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '0.86rem' }}>
                <strong>Dijkstra Outdoor Route Preview:</strong>{' '}
                {route.pathNodes.map(n => n.name).join(' → ')} ({route.totalDistanceM} m · ~{route.walkingTimeMin} min)
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
