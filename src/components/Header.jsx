import { Link } from 'react-router-dom'
import { useMapStore } from '../hooks/useMapStore'

const LogoIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"/>
  </svg>
)

const SearchIcon = (props) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
    <circle cx="11" cy="11" r="8"/>
    <line x1="21" y1="21" x2="16.65" y2="16.65"/>
  </svg>
)

const MenuIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="3" y1="12" x2="21" y2="12"/>
    <line x1="3" y1="6" x2="21" y2="6"/>
    <line x1="3" y1="18" x2="21" y2="18"/>
  </svg>
)

export default function Header({ onMenuClick }) {
  const { navigationMode, setNavigationMode } = useMapStore()

  const handleSearch = (e) => {
    e.preventDefault()
    const query = e.target.search.value.trim()
    if (query) {
      window.dispatchEvent(new CustomEvent('search-query', { detail: query }))
    }
  }

  return (
    <header className="header" role="banner">
      <div className="header-brand">
        <button
          className="icon-button"
          onClick={onMenuClick}
          aria-label="Toggle menu"
        >
          <MenuIcon />
        </button>
        <Link to="/" className="header-logo" aria-hidden="true" style={{ textDecoration: 'none' }}>
          <LogoIcon />
        </Link>
        <div className="header-title">
          <h1>NUTECH University</h1>
          <span>
            {navigationMode === 'outdoor'
              ? 'Outdoor Campus Navigation · Google Satellite'
              : 'Indoor Map & Distance Navigation · Floors 1–8'}
          </span>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '4px', background: 'rgba(255,255,255,0.14)', padding: '4px', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.18)' }}>
        <button
          type="button"
          onClick={() => setNavigationMode('indoor')}
          style={{
            padding: '7px 14px',
            borderRadius: '9px',
            border: 'none',
            cursor: 'pointer',
            fontSize: '0.82rem',
            fontWeight: 700,
            transition: 'all 0.15s ease',
            background: navigationMode === 'indoor' ? 'linear-gradient(135deg, #ff6b4a, #ea580c)' : 'transparent',
            color: '#ffffff',
            boxShadow: navigationMode === 'indoor' ? '0 2px 10px rgba(234,88,12,0.4)' : 'none'
          }}
        >
          Indoor (8 Floors)
        </button>
        <button
          type="button"
          onClick={() => setNavigationMode('outdoor')}
          style={{
            padding: '7px 14px',
            borderRadius: '9px',
            border: 'none',
            cursor: 'pointer',
            fontSize: '0.82rem',
            fontWeight: 700,
            transition: 'all 0.15s ease',
            background: navigationMode === 'outdoor' ? 'linear-gradient(135deg, #ff6b4a, #ea580c)' : 'transparent',
            color: '#ffffff',
            boxShadow: navigationMode === 'outdoor' ? '0 2px 10px rgba(234,88,12,0.4)' : 'none'
          }}
        >
          Outdoor (Campus)
        </button>
      </div>

      {navigationMode !== 'outdoor' ? (
        <form className="header-search" onSubmit={handleSearch} role="search">
          <SearchIcon className="search-icon" aria-hidden="true" />
          <input
            type="search"
            name="search"
            className="search-input"
            placeholder="Search rooms, labs, offices, lifts..."
            aria-label="Search destinations"
            autoComplete="off"
          />
        </form>
      ) : (
        <div style={{ width: '210px', textAlign: 'right', fontSize: '0.78rem', fontWeight: 600, color: '#fed7aa' }}>
          Sector I-12, Islamabad
        </div>
      )}
    </header>
  )
}
