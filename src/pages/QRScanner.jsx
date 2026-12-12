import { useState, useEffect, useRef, Suspense } from 'react'
import { Html5Qrcode } from 'html5-qrcode'
import { useMapStore } from '../hooks/useMapStore'
import { useNavigate } from 'react-router-dom'
import { resolveQRCode, hasOfflineData } from '../services/offlineLoader'
import ErrorBoundary from '../components/ErrorBoundary'
import { QRLoading } from '../components/Loading'

const BackArrowIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="19" y1="12" x2="5" y2="12"/>
    <polyline points="12 19 5 12 12 5"/>
  </svg>
)

const CameraIcon = (props) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
    <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/>
    <circle cx="12" cy="12" r="4"/>
  </svg>
)

const LocationIcon = (props) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
    <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/>
    <circle cx="12" cy="10" r="3"/>
  </svg>
)

const CheckIcon = (props) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
    <polyline points="20 6 9 17 4 12"/>
  </svg>
)

const DatabaseIcon = (props) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
    <ellipse cx="12" cy="5" rx="9" ry="3"/>
    <path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"/>
    <path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/>
  </svg>
)

function QRScannerContent() {
  const navigate = useNavigate()
  const { setStartLocation, selectedFloor, setSelectedFloor } = useMapStore()
  const [scanning, setScanning] = useState(false)
  const [permissionGranted, setPermissionGranted] = useState(false)
  const [error, setError] = useState(null)
  const [lastScan, setLastScan] = useState(null)
  const [manualLocationId, setManualLocationId] = useState('')
  const [offlineReady, setOfflineReady] = useState(false)
  const [checkingOffline, setCheckingOffline] = useState(true)
  const html5QrcodeRef = useRef(null)
  const mountedRef = useRef(true)
  const redirectTimeoutRef = useRef(null)

  // Check offline readiness on mount
  useEffect(() => {
    const checkOffline = async () => {
      try {
        const ready = await hasOfflineData()
        setOfflineReady(ready)
      } catch (e) {
        setOfflineReady(false)
      } finally {
        setCheckingOffline(false)
      }
    }
    checkOffline()
  }, [])

  const startScanner = async () => {
    if (html5QrcodeRef.current) return

    try {
      const html5Qrcode = new Html5Qrcode('qr-reader')
      html5QrcodeRef.current = html5Qrcode

      await html5Qrcode.start(
        { facingMode: 'environment' },
        {
          fps: 10,
          qrbox: { width: 250, height: 250 }
        },
        (decodedText, decodedResult) => {
          onScanSuccess(decodedText, decodedResult)
        },
        () => {
          // Ignore scanning errors (happens frequently when no QR in view)
        }
      )

      if (!mountedRef.current) {
        await stopScanner()
        return
      }

      setScanning(true)
      setPermissionGranted(true)
      setError(null)
    } catch (err) {
      console.error('QR Scanner error:', err)
      if (mountedRef.current) {
        setError(err.message || 'Failed to start camera. Please check permissions.')
        setPermissionGranted(false)
      }
      html5QrcodeRef.current = null
    }
  }

  const stopScanner = async () => {
    const instance = html5QrcodeRef.current
    if (instance) {
      html5QrcodeRef.current = null
      try {
        if (instance.isScanning) {
          await instance.stop()
        }
      } catch (err) {
        console.error('Error stopping scanner:', err)
      }
      if (mountedRef.current) {
        setScanning(false)
      }
    }
  }

  const onScanSuccess = async (decodedText) => {
    console.log('QR Code scanned:', decodedText)

    // Resolve QR code using offline-capable loader
    const room = await resolveQRCode(decodedText)

    if (room) {
      await stopScanner()
      setStartLocation({
        id: room.id,
        x: room.doorX || room.x,
        y: room.doorY || room.y,
        floor: room.floor
      })
      setSelectedFloor(room.floor)
      setLastScan({ text: decodedText, room, timestamp: new Date() })
      setError(null)

      // Auto-navigate back to dashboard after successful scan
      redirectTimeoutRef.current = setTimeout(() => navigate('/'), 1500)
    } else {
      setLastScan({ text: decodedText, room: null, timestamp: new Date() })
      setError(`Unknown QR code: ${decodedText}. Not a registered checkpoint.`)
    }
  }

  const handleManualEntry = async () => {
    const locationId = manualLocationId.trim().toUpperCase()
    if (!locationId) return

    // Try to resolve via offline loader (handles both direct IDs and QR codes)
    const room = await resolveQRCode(locationId)

    if (room) {
      setStartLocation({
        id: room.id,
        x: room.doorX || room.x,
        y: room.doorY || room.y,
        floor: room.floor
      })
      setSelectedFloor(room.floor)
      setLastScan({ text: locationId, room, timestamp: new Date() })
      setManualLocationId('')
      setError(null)
      navigate('/')
    } else {
      setError(`Location "${locationId}" not found. Check the ID and try again.`)
    }
  }

  // Cleanup on unmount
  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      if (redirectTimeoutRef.current) {
        clearTimeout(redirectTimeoutRef.current)
      }
      stopScanner()
    }
  }, [])

  // Auto-start scanner on mount
  useEffect(() => {
    startScanner()
  }, [])

  return (
    <div className="qr-scanner-page">
      <header className="qr-scanner-header">
        <button
          className="icon-button"
          onClick={() => navigate('/')}
          aria-label="Back to dashboard"
        >
          <BackArrowIcon />
        </button>
        <h2 style={{ fontSize: '1.1rem', fontWeight: '600', color: 'var(--color-primary)' }}>
          QR Checkpoint Scanner
        </h2>
        <div style={{ width: '40px', display: 'flex', justifyContent: 'flex-end' }}>
          {checkingOffline ? (
            <span style={{ fontSize: '0.7rem', color: 'var(--color-text-muted)' }}>Checking...</span>
          ) : offlineReady ? (
            <span style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.7rem', color: 'var(--color-success)' }}>
              <DatabaseIcon style={{ width: '14px', height: '14px' }} />
              Offline Ready
            </span>
          ) : (
            <span style={{ fontSize: '0.7rem', color: 'var(--color-warning)' }}>Online Only</span>
          )}
        </div>
      </header>

      <div className="qr-scanner-content">
        <div className="qr-video-container">
          <div id="qr-reader" style={{ width: '100%', height: '100%' }} />
          <div className="qr-overlay">
            <div className="qr-frame" aria-hidden="true" />
          </div>
          {!permissionGranted && (
            <div style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              background: 'rgba(0,0,0,0.8)',
              color: 'white',
              padding: '20px',
              textAlign: 'center'
            }}>
              <CameraIcon style={{ width: '48px', height: '48px', marginBottom: '16px', opacity: '0.7' }} />
              <p style={{ fontSize: '1rem', marginBottom: '8px' }}>Camera permission required</p>
              <p style={{ fontSize: '0.875rem', opacity: '0.8' }}>
                Allow camera access to scan QR checkpoints
              </p>
            </div>
          )}
        </div>

        <div className="qr-scanner-status">
          <div className={`qr-status-text ${scanning ? 'scanning' : ''}`}>
            {scanning ? 'Scanning for QR codes...' : 'Starting camera...'}
          </div>
          <div className="qr-status-subtext">
            Point camera at a QR checkpoint sticker near lifts, stairs, or entrances
          </div>
          {error && (
            <div style={{ color: 'var(--color-error)', marginTop: '12px', fontSize: '0.875rem' }}>
              {error}
            </div>
          )}
          {lastScan && lastScan.room && (
            <div style={{ color: 'var(--color-success)', marginTop: '12px', fontSize: '0.9rem' }}>
              <CheckIcon style={{ width: '18px', height: '18px', display: 'inline-block', marginRight: '8px', verticalAlign: 'middle' }} />
              Location set: {lastScan.room.name} (Floor {lastScan.room.floor})
            </div>
          )}
          {lastScan && !lastScan.room && (
            <div style={{ color: 'var(--color-warning)', marginTop: '12px', fontSize: '0.9rem' }}>
              Scanned: {lastScan.text} — Not a registered checkpoint
            </div>
          )}
        </div>

        <div className="qr-manual-entry">
          <div style={{ display: 'flex', gap: '8px', marginBottom: '12px' }}>
            <input
              type="text"
              value={manualLocationId}
              onChange={(e) => setManualLocationId(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleManualEntry()}
              placeholder="Enter location ID (e.g., F1-07, F2-ENTRANCE)..."
              style={{
                flex: 1,
                padding: '12px 16px',
                border: '1px solid var(--color-border)',
                borderRadius: 'var(--radius-md)',
                fontSize: '0.9rem',
                background: 'var(--color-surface)'
              }}
            />
            <button
              className="qr-manual-btn"
              onClick={handleManualEntry}
              style={{ padding: '12px 20px', whiteSpace: 'nowrap' }}
            >
              Set Location
            </button>
          </div>
          <p style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', textAlign: 'center' }}>
            QR codes update your location when scanned. They do not provide continuous indoor GPS tracking.
            {offlineReady && ' • Works offline after first visit.'}
          </p>
        </div>
      </div>
    </div>
  )
}

function QRScannerWrapper() {
  return (
    <ErrorBoundary fallback={(error, retry) => (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100vh', padding: '20px', gap: '16px' }}>
        <h2>QR Scanner Error</h2>
        <p style={{ color: 'var(--color-text-muted)', margin: 0 }}>{error?.message || 'Camera or scanner failed to initialize'}</p>
        <button onClick={retry} className="nav-btn primary">Retry</button>
      </div>
    )}>
      <Suspense fallback={<QRLoading />}>
        <QRScannerContent />
      </Suspense>
    </ErrorBoundary>
  )
}

export default QRScannerWrapper