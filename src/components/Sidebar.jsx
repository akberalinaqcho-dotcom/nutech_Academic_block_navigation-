import { useState, useMemo, useEffect } from 'react'
import { useMapStore, EXACT_FLOOR_PLANS, ALL_EXACT_ROOMS } from '../hooks/useMapStore'

const SearchIcon = (props) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
    <circle cx="11" cy="11" r="8"/>
    <line x1="21" y1="21" x2="16.65" y2="16.65"/>
  </svg>
)

const TYPE_META = {
  Lab: { label: 'Laboratory', icon: 'lab' },
  Room: { label: 'Room', icon: 'class' },
  Office: { label: 'Office', icon: 'office' },
  Library: { label: 'Library', icon: 'library' },
  Cafe: { label: 'Café', icon: 'cafe' },
  Shop: { label: 'Stationery', icon: 'default' },
  Studio: { label: 'Media Studio', icon: 'lab' },
  'Rest room': { label: 'Rest Room', icon: 'restroom' },
  Washroom: { label: 'Washroom', icon: 'restroom' },
  'Lift/Stairs': { label: 'Lift / Stairs', icon: 'lift' },
  Entrance: { label: 'Entrance', icon: 'office' },
  Exit: { label: 'Exit', icon: 'office' }
}

const RoomIcon = ({ type }) => {
  const icons = {
    lab: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="2" y="3" width="20" height="14" rx="2"/>
        <path d="M8 21h8M12 17v4"/>
      </svg>
    ),
    class: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/>
        <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>
      </svg>
    ),
    office: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
        <circle cx="12" cy="7" r="4"/>
      </svg>
    ),
    library: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/>
        <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>
      </svg>
    ),
    cafe: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M17 8h1a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2h-1M9 2v16M5 8h1a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H5v6zM3 16v2a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-2"/>
      </svg>
    ),
    restroom: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="7" r="4"/>
        <path d="M5 21v-2a7 7 0 0 1 14 0v2"/>
      </svg>
    ),
    lift: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="2" y="2" width="20" height="20" rx="2"/>
        <line x1="2" y1="9" x2="22" y2="9"/>
        <line x1="2" y1="15" x2="22" y2="15"/>
      </svg>
    ),
    default: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="3" width="18" height="18" rx="2"/>
      </svg>
    )
  }
  return icons[type] || icons.default
}

export default function Sidebar({ onCloseMobile }) {
  const [activeTab, setActiveTab] = useState('floors')
  const [searchQuery, setSearchQuery] = useState('')
  const { selectedFloor, setSelectedFloor, selectedRoom, setSelectedRoom } = useMapStore()

  // Ordered 1, 2, 3, 4, 5, 6, 7, 8
  const floors = useMemo(() => [1, 2, 3, 4, 5, 6, 7, 8].map(n => EXACT_FLOOR_PLANS[n]), [])

  const allRooms = ALL_EXACT_ROOMS

  const filteredRooms = useMemo(() => {
    if (!searchQuery.trim()) return allRooms
    const query = searchQuery.toLowerCase()
    return allRooms.filter(room =>
      room.name.toLowerCase().includes(query) ||
      (room.roomNumber || '').toLowerCase().includes(query) ||
      room.id.toLowerCase().includes(query) ||
      room.type.toLowerCase().includes(query) ||
      `floor ${room.floor}`.includes(query)
    )
  }, [allRooms, searchQuery])

  const handleRoomClick = (room) => {
    setSelectedFloor(room.floor)
    setSelectedRoom(room)
    if (onCloseMobile) onCloseMobile()
  }

  const handleFloorClick = (floor) => {
    setSelectedFloor(floor.number)
    if (onCloseMobile) onCloseMobile()
  }

  useEffect(() => {
    const handler = (e) => {
      setSearchQuery(e.detail)
      setActiveTab('search')
    }
    window.addEventListener('search-query', handler)
    return () => window.removeEventListener('search-query', handler)
  }, [])

  return (
    <aside className="sidebar" role="complementary" aria-label="Navigation sidebar">
      <div className="sidebar-header">
        <span className="sidebar-title">Floors &amp; Locations (1–8)</span>
      </div>

      <div className="sidebar-tabs" role="tablist">
        <button
          className={`sidebar-tab ${activeTab === 'floors' ? 'active' : ''}`}
          role="tab"
          aria-selected={activeTab === 'floors'}
          onClick={() => setActiveTab('floors')}
        >
          Floors (1–8)
        </button>
        <button
          className={`sidebar-tab ${activeTab === 'search' ? 'active' : ''}`}
          role="tab"
          aria-selected={activeTab === 'search'}
          onClick={() => setActiveTab('search')}
        >
          Search
        </button>
        <button
          className={`sidebar-tab ${activeTab === 'rooms' ? 'active' : ''}`}
          role="tab"
          aria-selected={activeTab === 'rooms'}
          onClick={() => setActiveTab('rooms')}
        >
          By Floor
        </button>
      </div>

      <div className="sidebar-content">
        {/* Floors 1-8 Panel */}
        <div className={`sidebar-panel ${activeTab === 'floors' ? 'active' : ''}`} role="tabpanel">
          <div className="floor-selector">
            {floors.map(floor => (
              <button
                key={floor.id}
                className={`floor-button ${selectedFloor === floor.number ? 'active' : ''}`}
                onClick={() => handleFloorClick(floor)}
              >
                <div className="floor-info">
                  <span className="floor-number">{floor.name}</span>
                  <span className="floor-status available">28.42 m corridor</span>
                </div>
                <span className="floor-rooms-count">
                  {floor.rooms.length} locations
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Search Panel */}
        <div className={`sidebar-panel ${activeTab === 'search' ? 'active' : ''}`} role="tabpanel">
          <div style={{ marginBottom: '16px', position: 'relative' }}>
            <SearchIcon className="search-icon" style={{ top: '20px' }} />
            <input
              type="search"
              className="search-input"
              placeholder="Search rooms, labs, offices..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{ width: '100%', paddingLeft: '40px' }}
            />
          </div>
          <div className="room-list">
            {filteredRooms.length === 0 ? (
              <p style={{ color: 'var(--color-text-muted)', fontSize: '0.875rem', textAlign: 'center', padding: '20px' }}>
                No results found
              </p>
            ) : (
              filteredRooms.map(room => {
                const iconType = TYPE_META[room.type]?.icon || 'default'
                return (
                  <button
                    key={room.id}
                    className={`room-item ${selectedRoom?.id === room.id ? 'selected' : ''}`}
                    onClick={() => handleRoomClick(room)}
                  >
                    <div className={`room-icon ${iconType}`}>
                      <RoomIcon type={iconType} />
                    </div>
                    <div className="room-details">
                      <div className="room-name">
                        {room.name}
                        {room.roomNumber && !room.name.includes(room.roomNumber) ? ` (${room.roomNumber})` : ''}
                      </div>
                      <div className="room-type">{TYPE_META[room.type]?.label || room.type}</div>
                      <div className="room-number">Floor {room.floor}</div>
                    </div>
                  </button>
                )
              })
            )}
          </div>
        </div>

        {/* By Floor Panel */}
        <div className={`sidebar-panel ${activeTab === 'rooms' ? 'active' : ''}`} role="tabpanel">
          {floors.map(floor => (
            <div key={floor.id} style={{ marginBottom: '20px' }}>
              <h4 style={{ fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--color-primary)', marginBottom: '8px', padding: '0 4px' }}>
                Floor {floor.number} ({floor.rooms.length})
              </h4>
              <div className="room-list">
                {floor.rooms.map(room => {
                  const iconType = TYPE_META[room.type]?.icon || 'default'
                  return (
                    <button
                      key={room.id}
                      className={`room-item ${selectedRoom?.id === room.id ? 'selected' : ''}`}
                      onClick={() => handleRoomClick(room)}
                    >
                      <div className={`room-icon ${iconType}`}>
                        <RoomIcon type={iconType} />
                      </div>
                      <div className="room-details">
                        <div className="room-name">
                          {room.name}
                          {room.roomNumber && !room.name.includes(room.roomNumber) ? ` (${room.roomNumber})` : ''}
                        </div>
                        <div className="room-number">{TYPE_META[room.type]?.label || room.type}</div>
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </aside>
  )
}
