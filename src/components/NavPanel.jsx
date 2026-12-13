import { useMemo } from 'react'
import { useMapStore } from '../hooks/useMapStore'
import ErrorBoundary from './ErrorBoundary'

const StartIcon = (props) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="18" height="18" {...props}>
    <circle cx="12" cy="12" r="10"/>
    <polygon points="10 8 16 12 10 16"/>
  </svg>
)

const DestinationIcon = (props) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="18" height="18" {...props}>
    <circle cx="12" cy="12" r="3"/>
    <path d="M12 2v2M12 20v2M2 12h2M20 12h2"/>
  </svg>
)

const FloorIcon = (props) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="18" height="18" {...props}>
    <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/>
    <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>
  </svg>
)

const DistanceIcon = (props) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="18" height="18" {...props}>
    <path d="M21 21l-6-6m2-5a7 7 0 1 1-10 0 7 7 0 0 1 10 0z"/>
  </svg>
)

const ArrowUpIcon = (props) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="14" height="14" {...props}>
    <line x1="12" y1="19" x2="12" y2="5"/>
    <polyline points="5 12 12 5 19 12"/>
  </svg>
)

const ArrowDownIcon = (props) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="14" height="14" {...props}>
    <line x1="12" y1="5" x2="12" y2="19"/>
    <polyline points="19 12 12 19 5 12"/>
  </svg>
)

const PlayIcon = (props) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="16" height="16" {...props}>
    <polygon points="5 3 19 12 5 21"/>
  </svg>
)

const PauseIcon = (props) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="16" height="16" {...props}>
    <rect x="6" y="4" width="4" height="16"/>
    <rect x="14" y="4" width="4" height="16"/>
  </svg>
)

const RefreshIcon = (props) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="16" height="16" {...props}>
    <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/>
    <path d="M3 3v5h5"/>
  </svg>
)

const LocationPinIcon = (props) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="16" height="16" {...props}>
    <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/>
    <circle cx="12" cy="10" r="3"/>
  </svg>
)

function NavPanel() {
  const {
    startLocation,
    selectedRoom,
    selectedFloor,
    currentRoute,
    routeSegments,
    routeDistance,
    routeInstructions,
    routeFloors,
    routeError,
    clearRoute,
    setFloorForRouteStep,
    isWalking,
    walkDistanceM,
    startWalk,
    pauseWalk,
    resumeWalk,
    verticalMode,
    setVerticalMode
  } = useMapStore()

  // Active segment index for highlighting current step during character walk
  const activeStepIndex = useMemo(() => {
    if (!routeSegments || routeSegments.length === 0) return -1
    if (walkDistanceM <= 0 && !isWalking) return -1
    let acc = 0
    for (let i = 0; i < routeSegments.length; i++) {
      acc += routeSegments[i].distance_m
      if (walkDistanceM <= acc) return i
    }
    return routeSegments.length // arrived
  }, [routeSegments, walkDistanceM, isWalking])

  const startLocationDisplay = useMemo(() => {
    if (!startLocation) return 'Select starting point on map'
    return `${startLocation.name}, Floor ${startLocation.floor}`
  }, [startLocation])

  const destinationDisplay = useMemo(() => {
    if (!selectedRoom) return 'Select destination on map'
    return `${selectedRoom.name}, Floor ${selectedRoom.floor}`
  }, [selectedRoom])

  const distanceDisplay = useMemo(() => {
    if (routeDistance == null) return '—'
    const mins = Math.max(0.2, Math.round((routeDistance / 75) * 10) / 10)
    return `${routeDistance.toFixed(2).replace(/\.00$/, '.0')} meter · ~${mins} min`
  }, [routeDistance])

  const canCalculateRoute = Boolean(startLocation && selectedRoom)

  const handlePrimaryWalkBtn = () => {
    if (!canCalculateRoute) return
    if (isWalking) {
      pauseWalk()
    } else if (walkDistanceM > 0 && routeDistance != null && walkDistanceM < routeDistance) {
      resumeWalk()
    } else {
      startWalk()
    }
  }

  return (
    <nav className="nav-panel" role="region" aria-label="Navigation information">
      <div className="nav-section">
        <span className="nav-section-title">Shortest Path &amp; Distance</span>

        <div className="nav-row">
          <StartIcon />
          <div>
            <span className="nav-label">From</span>
            <div className="nav-value" style={{ fontSize: '0.8rem' }}>{startLocationDisplay}</div>
          </div>
        </div>

        <div className="nav-row">
          <DestinationIcon />
          <div>
            <span className="nav-label">To</span>
            <div className="nav-value" style={{ fontSize: '0.8rem' }}>{destinationDisplay}</div>
          </div>
        </div>

        <div className="nav-row">
          <FloorIcon />
          <div>
            <span className="nav-label">Current Floor</span>
            <div className="nav-value">
              Floor {selectedFloor}
              {routeFloors && routeFloors.length > 1 && (
                <span style={{ marginLeft: '8px', fontSize: '0.75rem', color: '#1a73e8' }}>
                  ({routeFloors.map(f => `F${f}`).join(' → ')})
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="nav-row">
          <DistanceIcon />
          <div>
            <span className="nav-label">Shortest Distance &amp; ETA</span>
            <div className="nav-value" style={{ fontSize: '0.9rem', color: '#15803d', fontWeight: 700 }}>{distanceDisplay}</div>
          </div>
        </div>

        <div className="gm-vert-mode-row" style={{ marginTop: '4px' }}>
          {[
            { key: 'auto', label: 'Auto' },
            { key: 'lift', label: 'Lift' },
            { key: 'stairs', label: 'Stairs' },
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
      </div>

      <div className="nav-divider" aria-hidden="true"></div>

      <div className="nav-section" style={{ flex: 1 }}>
        <span className="nav-section-title">Step-by-Step Distance</span>

        <div className="nav-route-info" style={{ flex: 1, overflowY: 'auto', maxHeight: '100%' }}>
          {routeError ? (
            <p style={{ color: 'var(--color-error)', fontSize: '0.85rem', padding: '8px' }}>
              {routeError}
            </p>
          ) : routeInstructions && routeInstructions.length > 0 ? (
            routeInstructions.map((instruction, index) => (
              <div
                key={index}
                className={`nav-instruction ${instruction.floorChange ? 'floor-change' : ''} ${activeStepIndex === index ? 'active-step' : ''}`}
              >
                <span
                  className="nav-instruction-number"
                  style={
                    activeStepIndex === index
                      ? { background: '#188038' }
                      : instruction.floorChange
                        ? { background: instruction.direction === 'up' ? 'var(--color-success)' : 'var(--color-error)' }
                        : undefined
                  }
                >
                  {instruction.floorChange
                    ? (instruction.direction === 'up' ? <ArrowUpIcon /> : <ArrowDownIcon />)
                    : index + 1}
                </span>
                <span style={{ flex: 1 }}>{instruction.text}</span>
                {instruction.floorChange && instruction.targetFloor && (
                  <button
                    className="floor-change-btn"
                    onClick={() => setFloorForRouteStep(instruction.targetFloor)}
                    style={{
                      padding: '4px 10px',
                      fontSize: '0.72rem',
                      border: '1px solid var(--color-secondary)',
                      borderRadius: '4px',
                      background: 'white',
                      color: 'var(--color-primary)',
                      cursor: 'pointer',
                      fontWeight: 600,
                      whiteSpace: 'nowrap'
                    }}
                  >
                    View Floor {instruction.targetFloor}
                  </button>
                )}
              </div>
            ))
          ) : (
            <p style={{ color: 'var(--color-text-muted)', fontSize: '0.85rem', padding: '8px' }}>
              Select a starting point and destination on any floor (1–8), then press <strong>Start</strong> to move the character along the shortest path.
            </p>
          )}
        </div>
      </div>

      <div className="nav-divider" aria-hidden="true"></div>

      <div className="nav-section" style={{ flex: '0 0 215px', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
        <div className="nav-actions" style={{ flexDirection: 'column', gap: '8px' }}>
          <button
            className="nav-btn primary"
            onClick={handlePrimaryWalkBtn}
            disabled={!canCalculateRoute}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              padding: '10px 14px',
              background: isWalking ? '#ea8600' : '#1a73e8'
            }}
          >
            {isWalking ? <PauseIcon /> : <PlayIcon />}
            {isWalking
              ? 'Pause Walk'
              : walkDistanceM > 0 && routeDistance != null && walkDistanceM >= routeDistance
                ? 'Replay Walk'
                : walkDistanceM > 0
                  ? 'Resume Walk'
                  : 'Start Walk'}
          </button>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              className="nav-btn secondary"
              onClick={() => window.dispatchEvent(new CustomEvent('set-current-location'))}
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', padding: '8px 10px', fontSize: '0.8rem' }}
            >
              <LocationPinIcon />
              Set Start
            </button>
            {currentRoute && (
              <button
                className="nav-btn secondary"
                onClick={clearRoute}
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', padding: '8px 10px', fontSize: '0.8rem' }}
              >
                <RefreshIcon />
                Clear
              </button>
            )}
          </div>
        </div>
      </div>
    </nav>
  )
}

function NavPanelWrapper() {
  return (
    <ErrorBoundary fallback={(error, retry) => (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', padding: '20px', gap: '16px' }}>
        <h3>Navigation Panel Error</h3>
        <p style={{ color: 'var(--color-text-muted)', margin: 0 }}>{error?.message || 'Failed to load navigation panel'}</p>
        <button onClick={retry} className="nav-btn primary">Retry</button>
      </div>
    )}>
      <NavPanel />
    </ErrorBoundary>
  )
}

export default NavPanelWrapper
