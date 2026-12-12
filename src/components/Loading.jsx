const SpinnerIcon = (props) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="spin" {...props}>
    <path d="M21 12a9 9 0 1 1-6.219-8.56"/>
  </svg>
)

const MapIcon = (props) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" {...props}>
    <rect x="3" y="3" width="18" height="18" rx="2"/>
    <path d="M9 3v18M15 3v18M3 9h18M3 15h18"/>
  </svg>
)

export function LoadingSpinner({ size = 32, message = 'Loading...' }) {
  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '40px 20px',
      gap: '16px'
    }}>
      <SpinnerIcon style={{ width: size, height: size, color: 'var(--color-primary)' }} />
      <p style={{ color: 'var(--color-text-muted)', fontSize: '0.9rem', margin: 0 }}>{message}</p>
    </div>
  )
}

export function MapLoading({ message = 'Loading floor plan...' }) {
  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      height: '100%',
      gap: '16px',
      color: 'var(--color-text-muted)'
    }}>
      <MapIcon style={{ width: '48px', height: '48px', opacity: '0.5' }} />
      <p style={{ fontSize: '1rem', margin: 0 }}>{message}</p>
      <p style={{ fontSize: '0.8rem', opacity: '0.7' }}>Preparing architectural map data</p>
    </div>
  )
}

export function SearchLoading() {
  return (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '20px',
      gap: '8px',
      color: 'var(--color-text-muted)'
    }}>
      <SpinnerIcon style={{ width: '16px', height: '16px' }} />
      <span style={{ fontSize: '0.875rem' }}>Searching...</span>
    </div>
  )
}

export function RouteLoading() {
  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '20px',
      gap: '12px',
      color: 'var(--color-text-muted)'
    }}>
      <SpinnerIcon style={{ width: '24px', height: '24px' }} />
      <p style={{ fontSize: '0.9rem', margin: 0 }}>Calculating shortest route...</p>
      <p style={{ fontSize: '0.75rem', opacity: '0.7' }}>Running A* pathfinding algorithm</p>
    </div>
  )
}

export function QRLoading() {
  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '20px',
      gap: '12px',
      color: 'var(--color-text-muted)'
    }}>
      <SpinnerIcon style={{ width: '24px', height: '24px' }} />
      <p style={{ fontSize: '0.9rem', margin: 0 }}>Starting camera...</p>
      <p style={{ fontSize: '0.75rem', opacity: '0.7' }}>Requesting camera permission</p>
    </div>
  )
}