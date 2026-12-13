import { Outlet } from 'react-router-dom'
import { useState, useEffect } from 'react'
import Header from './Header'
import Sidebar from './Sidebar'
import NavPanel from './NavPanel'
import { useMapStore } from '../hooks/useMapStore'

export default function Layout() {
  const {
    navigationMode,
    indoorSidebarOpen,
    setIndoorSidebarOpen,
    selectedRoom,
    startLocation,
    currentRoute,
  } = useMapStore()

  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth <= 1024 : false
  )

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth <= 1024)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  const isOutdoor = navigationMode === 'outdoor'
  const showSidebar = !isOutdoor && indoorSidebarOpen
  const showNavPanel = !isOutdoor && Boolean(selectedRoom || startLocation || currentRoute)

  const layoutStyle = isOutdoor
    ? {
        gridTemplateColumns: '1fr',
        gridTemplateRows: 'var(--header-height) 1fr',
        gridTemplateAreas: '"header" "main"',
      }
    : {
        gridTemplateColumns: showSidebar && !isMobile ? 'var(--sidebar-width) 1fr' : '1fr',
        gridTemplateRows: showNavPanel
          ? 'var(--header-height) 1fr var(--nav-panel-height)'
          : 'var(--header-height) 1fr',
        gridTemplateAreas: showSidebar && !isMobile
          ? (showNavPanel
              ? '"header header" "sidebar main" "navpanel navpanel"'
              : '"header header" "sidebar main"')
          : (showNavPanel
              ? '"header" "main" "navpanel"'
              : '"header" "main"'),
      }

  return (
    <div className="layout" style={layoutStyle}>
      <Header onMenuClick={() => setIndoorSidebarOpen(!indoorSidebarOpen)} />
      {showSidebar && (
        <div className={`sidebar-wrap ${isMobile ? 'open' : ''}`}>
          <Sidebar onCloseMobile={() => setIndoorSidebarOpen(false)} />
        </div>
      )}
      {isMobile && showSidebar && (
        <div className="sidebar-overlay" onClick={() => setIndoorSidebarOpen(false)} />
      )}
      <main className="main-map">
        <Outlet />
      </main>
      {showNavPanel && <NavPanel />}
    </div>
  )
}
