import { useState, useEffect, Suspense } from 'react'
import { useNavigate } from 'react-router-dom'
import { getCacheStatus, clearAllData, preloadAllData } from '../services/offlineLoader'
import { setSetting, getSetting } from '../services/indexedDB'
import ErrorBoundary from '../components/ErrorBoundary'
import { LoadingSpinner } from '../components/Loading'

const BackArrowIcon = (props) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
    <line x1="19" y1="12" x2="5" y2="12"/>
    <polyline points="12 19 5 12 12 5"/>
  </svg>
)

const CheckIcon = (props) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
    <polyline points="20 6 9 17 4 12"/>
  </svg>
)

const DownloadIcon = (props) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
    <polyline points="7 10 12 15 17 10"/>
    <line x1="12" y1="15" x2="12" y2="3"/>
  </svg>
)

const TrashIcon = (props) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
    <polyline points="3 6 5 6 21 6"/>
    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
  </svg>
)

const InfoIcon = (props) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
    <circle cx="12" cy="12" r="10"/>
    <line x1="12" y1="16" x2="12" y2="12"/>
    <line x1="12" y1="8" x2="12.01" y2="8"/>
  </svg>
)

const DatabaseIcon = (props) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
    <ellipse cx="12" cy="5" rx="9" ry="3"/>
    <path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"/>
    <path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/>
  </svg>
)

const RefreshIcon = (props) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
    <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/>
    <path d="M3 3v5h5"/>
  </svg>
)

function SettingsContent() {
  const navigate = useNavigate()
  const [cacheStatus, setCacheStatus] = useState({ cached: false, floors: 0, rooms: 0, hasGraph: false, lastUpdate: null })
  const [installable, setInstallable] = useState(false)
  const [deferredPrompt, setDeferredPrompt] = useState(null)
  const [autoUpdate, setAutoUpdate] = useState(true)
  const [locationHistory, setLocationHistory] = useState(true)
  const [analytics, setAnalytics] = useState(false)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    checkCacheStatus()
    loadSettings()

    // PWA install prompt
    const handleBeforeInstallPrompt = (e) => {
      e.preventDefault()
      setDeferredPrompt(e)
      setInstallable(true)
    }

    const handleAppInstalled = () => {
      setInstallable(false)
      setDeferredPrompt(null)
    }

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
    window.addEventListener('appinstalled', handleAppInstalled)

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
      window.removeEventListener('appinstalled', handleAppInstalled)
    }
  }, [])

  const loadSettings = async () => {
    const [autoUpdateSetting, locationHistorySetting, analyticsSetting] = await Promise.all([
      getSetting('autoUpdate', true),
      getSetting('locationHistory', true),
      getSetting('analytics', false)
    ])
    setAutoUpdate(autoUpdateSetting)
    setLocationHistory(locationHistorySetting)
    setAnalytics(analyticsSetting)
  }

  const checkCacheStatus = async () => {
    setLoading(true)
    try {
      const status = await getCacheStatus()
      setCacheStatus(status)
    } catch (e) {
      console.error('Cache status check failed:', e)
    } finally {
      setLoading(false)
    }
  }

  const handleInstall = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt()
      const { outcome } = await deferredPrompt.userChoice
      if (outcome === 'accepted') {
        setInstallable(false)
        setDeferredPrompt(null)
      }
    }
  }

  const handleClearCache = async () => {
    if (!confirm('Clear all cached data? You will need internet to re-download maps.')) return

    setLoading(true)
    try {
      await clearAllData()
      setCacheStatus({ cached: false, floors: 0, rooms: 0, hasGraph: false, lastUpdate: null })
      alert('Cache cleared. Refresh the page to re-download.')
    } catch (e) {
      console.error('Clear cache failed:', e)
      alert('Failed to clear cache. See console for details.')
    } finally {
      setLoading(false)
    }
  }

  const handleRefreshCache = async () => {
    setLoading(true)
    try {
      await preloadAllData()
      await checkCacheStatus()
      alert('Cache refreshed from network!')
    } catch (e) {
      console.error('Refresh cache failed:', e)
      alert('Failed to refresh cache. Check internet connection.')
    } finally {
      setLoading(false)
    }
  }

  const handleAutoUpdateChange = async (enabled) => {
    setAutoUpdate(enabled)
    await setSetting('autoUpdate', enabled)
  }

  const handleLocationHistoryChange = async (enabled) => {
    setLocationHistory(enabled)
    await setSetting('locationHistory', enabled)
  }

  const handleAnalyticsChange = async (enabled) => {
    setAnalytics(enabled)
    await setSetting('analytics', enabled)
  }

  const handleClearHistory = async () => {
    if (!confirm('Clear all navigation history?')) return
    try {
      // Clear from IndexedDB
      const { clearHistory } = await import('../services/indexedDB')
      await clearHistory()
      // Clear from localStorage
      localStorage.removeItem('nutech-nav-history')
      alert('History cleared')
    } catch (e) {
      console.error('Clear history failed:', e)
      alert('Failed to clear history')
    }
  }

  const formatSize = (bytes) => {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  }

  return (
    <div className="settings-page">
      <header className="settings-header">
        <button
          className="icon-button"
          onClick={() => navigate('/')}
          aria-label="Back to dashboard"
        >
          <BackArrowIcon />
        </button>
        <h2 style={{ fontSize: '1.1rem', fontWeight: '600', color: 'var(--color-primary)' }}>
          Settings
        </h2>
      </header>

      <div className="settings-content">
        {/* Offline & Cache Section */}
        <section className="settings-section">
          <div className="settings-section-title">
            <DatabaseIcon style={{ width: '18px', height: '18px', display: 'inline-block', marginRight: '8px', verticalAlign: 'middle' }} />
            Offline Support
          </div>

          <div className="settings-item">
            <div className="settings-item-info">
              <span className="settings-item-label">Offline Data</span>
              <span className="settings-item-description">
                {loading
                  ? 'Checking...'
                  : cacheStatus.cached
                    ? `${cacheStatus.floors} floors, ${cacheStatus.rooms} rooms cached - Ready for offline use`
                    : 'Not cached - Requires internet connection'}
              </span>
            </div>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              {!cacheStatus.cached && !loading && (
                <button className="settings-btn" onClick={handleRefreshCache} disabled={loading}>
                  <DownloadIcon style={{ width: '16px', height: '16px', marginRight: '6px' }} />
                  Download for Offline
                </button>
              )}
              {cacheStatus.cached && !loading && (
                <>
                  <button className="settings-btn" onClick={handleRefreshCache} disabled={loading}>
                    <RefreshIcon style={{ width: '16px', height: '16px', marginRight: '6px' }} />
                    Refresh
                  </button>
                  <button className="settings-btn danger" onClick={handleClearCache} disabled={loading}>
                    <TrashIcon style={{ width: '16px', height: '16px', marginRight: '6px' }} />
                    Clear Cache
                  </button>
                </>
              )}
              {loading && <span style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>Loading...</span>}
            </div>
          </div>

          <div className="settings-item">
            <div className="settings-item-info">
              <span className="settings-item-label">Install as App</span>
              <span className="settings-item-description">
                Add NUTECH Navigation to your home screen for offline access
              </span>
            </div>
            {installable && (
              <button className="settings-btn" onClick={handleInstall}>
                <DownloadIcon style={{ width: '16px', height: '16px', marginRight: '6px' }} />
                Install App
              </button>
            )}
            {!installable && cacheStatus.cached && (
              <span style={{ color: 'var(--color-success)', fontSize: '0.875rem' }}>
                <CheckIcon style={{ width: '16px', height: '16px', display: 'inline-block', marginRight: '6px', verticalAlign: 'middle' }} />
                Installed
              </span>
            )}
            {!installable && !cacheStatus.cached && (
              <span style={{ color: 'var(--color-text-muted)', fontSize: '0.875rem' }}>
                Download maps first
              </span>
            )}
          </div>

          <div className="settings-item">
            <div className="settings-item-info">
              <span className="settings-item-label">Auto-Update</span>
              <span className="settings-item-description">
                Automatically check for map and app updates when online
              </span>
            </div>
            <button
              className={`settings-toggle ${autoUpdate ? 'active' : ''}`}
              aria-label={autoUpdate ? 'Auto-update enabled' : 'Auto-update disabled'}
              onClick={() => handleAutoUpdateChange(!autoUpdate)}
            />
          </div>
        </section>

        {/* Data Section */}
        <section className="settings-section">
          <div className="settings-section-title">
            <InfoIcon style={{ width: '18px', height: '18px', display: 'inline-block', marginRight: '8px', verticalAlign: 'middle' }} />
            Data & Privacy
          </div>

          <div className="settings-item">
            <div className="settings-item-info">
              <span className="settings-item-label">Location History</span>
              <span className="settings-item-description">
                Stores your recent navigation history locally on this device
              </span>
            </div>
            <button
              className={`settings-toggle ${locationHistory ? 'active' : ''}`}
              aria-label={locationHistory ? 'Location history enabled' : 'Location history disabled'}
              onClick={() => handleLocationHistoryChange(!locationHistory)}
            />
          </div>

          <div className="settings-item">
            <div className="settings-item-info">
              <span className="settings-item-label">Analytics</span>
              <span className="settings-item-description">
                Help improve the app by sharing anonymous usage data
              </span>
            </div>
            <button
              className={`settings-toggle ${analytics ? 'active' : ''}`}
              aria-label={analytics ? 'Analytics enabled' : 'Analytics disabled'}
              onClick={() => handleAnalyticsChange(!analytics)}
            />
          </div>

          <div className="settings-item">
            <div className="settings-item-info">
              <span className="settings-item-label">Clear History</span>
              <span className="settings-item-description">
                Remove all saved locations and navigation history
              </span>
            </div>
            <button className="settings-btn danger" onClick={handleClearHistory} disabled={loading}>
              Clear
            </button>
          </div>
        </section>

        {/* About Section */}
        <section className="settings-section">
          <div className="settings-section-title">
            <InfoIcon style={{ width: '18px', height: '18px', display: 'inline-block', marginRight: '8px', verticalAlign: 'middle' }} />
            About
          </div>

          <div className="settings-item">
            <div className="settings-item-info">
              <span className="settings-item-label">Version</span>
              <span className="settings-item-description">1.0.0 (Beta)</span>
            </div>
          </div>

          <div className="settings-item">
            <div className="settings-item-info">
              <span className="settings-item-label">Data Source</span>
              <span className="settings-item-description">NUTECH University floor plans (Floors 1, 2, 5, 6, 7, 8)</span>
            </div>
          </div>

          <div className="settings-item">
            <div className="settings-item-info">
              <span className="settings-item-label">Missing Floors</span>
              <span className="settings-item-description">Floors 3 & 4 - Data not available</span>
            </div>
          </div>

          <div className="settings-item">
            <div className="settings-item-info">
              <span className="settings-item-label">Algorithm</span>
              <span className="settings-item-description">A* shortest path with multi-floor support</span>
            </div>
          </div>

          <div className="settings-item">
            <div className="settings-item-info">
              <span className="settings-item-label">Storage</span>
              <span className="settings-item-description">IndexedDB for offline data, localStorage for preferences</span>
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}

function SettingsWrapper() {
  return (
    <ErrorBoundary fallback={(error, retry) => (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '50vh', padding: '20px', gap: '16px' }}>
        <h2>Settings Error</h2>
        <p style={{ color: 'var(--color-text-muted)', margin: 0 }}>{error?.message || 'Failed to load settings'}</p>
        <button onClick={retry} className="nav-btn primary">Retry</button>
      </div>
    )}>
      <Suspense fallback={<LoadingSpinner size={32} message="Loading settings..." />}>
        <SettingsContent />
      </Suspense>
    </ErrorBoundary>
  )
}

export default SettingsWrapper