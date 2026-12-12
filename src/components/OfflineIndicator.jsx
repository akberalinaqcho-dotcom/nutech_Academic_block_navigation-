import { useState, useEffect } from 'react'
import { useOnlineStatus } from '../hooks/useOnlineStatus'

const WifiOffIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="1" y1="1" x2="23" y2="23"/>
    <path d="M16.72 11.06A10.94 10.94 0 0 1 19 12.55"/>
    <path d="M5 12.55a10.94 10.94 0 0 1 5.17-2.39"/>
    <path d="M10.71 5.05A16 16 0 0 1 22.58 9"/>
    <path d="M1.42 9a15.91 15.91 0 0 1 4.7-2.88"/>
    <path d="M8.5 16.5a5 5 0 0 1 7 0"/>
  </svg>
)

export default function OfflineIndicator() {
  const isOnline = useOnlineStatus()
  const [wasOffline, setWasOffline] = useState(false)

  useEffect(() => {
    if (!isOnline) {
      setWasOffline(true)
    } else if (wasOffline) {
      setWasOffline(false)
    }
  }, [isOnline, wasOffline])

  if (isOnline && !wasOffline) return null

  return (
    <div className={`offline-indicator ${!isOnline ? 'visible' : ''}`} role="alert" aria-live="assertive">
      <div className="offline-toast">
        <WifiOffIcon aria-hidden="true" />
        <span>{!isOnline ? 'You are offline. Using cached data.' : 'Back online! Syncing...'}</span>
      </div>
    </div>
  )
}