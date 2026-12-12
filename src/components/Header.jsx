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
          <span>Indoor Map &amp; Distance Navigation · Floors 1–8</span>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', background: '#f1f5f9', padding: '4px', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
        <button
          type="button"
          onClick={() => setNavigationMode('indoor')}
          style={{
            padding: '6px 12px',
            borderRadius: '7px',
            border: 'none',
            cursor: 'pointer',
            fontSize: '0.8rem',
            fontWeight: 600,
            background: navigationMode === 'indoor' ? '#1e3a5f' : 'transparent',
            color: navigationMode === 'indoor' ? '#ffffff' : '#475569'
          }}
        >
          Indoor (8 Floors)
        </button>
        <button
          type="button"
          onClick={() => setNavigationMode('outdoor')}
          style={{
            padding: '6px 12px',
            borderRadius: '7px',
            border: 'none',
            cursor: 'pointer',
            fontSize: '0.8rem',
            fontWeight: 600,
            background: navigationMode === 'outdoor' ? '#2563eb' : 'transparent',
            color: navigationMode === 'outdoor' ? '#ffffff' : '#475569'
          }}
        >
          Outdoor (Campus)
        </button>
      </div>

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
    </header>
  )
}
