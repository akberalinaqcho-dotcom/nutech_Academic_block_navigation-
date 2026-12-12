import { useEffect, Suspense } from 'react'
import { useMapStore } from '../hooks/useMapStore'
import MapView from '../components/MapView'
import OutdoorMap from '../components/OutdoorMap'
import ErrorBoundary from '../components/ErrorBoundary'
import { MapLoading } from '../components/Loading'

function DashboardContent() {
  const { calculateRoute, selectedRoom, startLocation, navigationMode, setNavigationMode } = useMapStore()

  useEffect(() => {
    const handleCalculateRoute = () => {
      calculateRoute()
    }
    window.addEventListener('calculate-route', handleCalculateRoute)
    return () => window.removeEventListener('calculate-route', handleCalculateRoute)
  }, [calculateRoute])

  // Auto-calculate shortest route whenever both start & destination are selected
  useEffect(() => {
    if (startLocation && selectedRoom) {
      calculateRoute()
    }
  }, [startLocation, selectedRoom, calculateRoute])

  return (
    <div className="dashboard" style={{ width: '100%', height: '100%', position: 'relative' }}>
      <Suspense fallback={<MapLoading />}>
        <ErrorBoundary fallback={(error, retry) => (
          <div style={{ padding: '20px' }}>
            <h3>Map Error</h3>
            <p>{error?.message || 'Failed to load map'}</p>
            <button onClick={retry} className="nav-btn primary" style={{ marginTop: '12px' }}>Retry</button>
          </div>
        )}>
          {navigationMode === 'outdoor'
            ? <OutdoorMap onSwitchToIndoor={() => setNavigationMode('indoor')} />
            : <MapView />}
        </ErrorBoundary>
      </Suspense>
    </div>
  )
}

export default function Dashboard() {
  return (
    <ErrorBoundary fallback={(error, retry) => (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', padding: '20px' }}>
        <h2>Dashboard Error</h2>
        <p style={{ color: 'var(--color-text-muted)', margin: '12px 0' }}>{error?.message || 'An error occurred'}</p>
        <button onClick={retry} className="nav-btn primary">Reload</button>
      </div>
    )}>
      <DashboardContent />
    </ErrorBoundary>
  )
}
