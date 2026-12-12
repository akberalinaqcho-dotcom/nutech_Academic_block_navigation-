import React, { Component } from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import './styles/main.css'

class RootErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { error: null }
  }

  static getDerivedStateFromError(error) {
    return { error }
  }

  componentDidCatch(error, info) {
    console.error('[RootErrorBoundary]', error, info)
  }

  render() {
    if (this.state.error) {
      return (
        <div style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: '100vh',
          padding: '24px',
          textAlign: 'center',
          background: '#f5f5f0',
          fontFamily: 'sans-serif'
        }}>
          <h2 style={{ color: '#1e3a5f', marginBottom: '12px' }}>NUTECH Indoor Navigation failed to start</h2>
          <p style={{ color: '#c62828', maxWidth: '640px', wordBreak: 'break-word' }}>
            {this.state.error?.message || String(this.state.error)}
          </p>
          <p style={{ color: '#6b6b6b', maxWidth: '640px', marginTop: '12px' }}>
            Please press F12 and check the Console tab — the first red error shows the exact file and line.
            Then stop the dev server (Ctrl+C), run <strong>npm install</strong>, and run <strong>npm run dev</strong> again.
          </p>
          <button
            onClick={() => window.location.reload()}
            style={{
              marginTop: '20px',
              padding: '12px 24px',
              background: '#1e3a5f',
              color: 'white',
              border: 'none',
              borderRadius: '8px',
              cursor: 'pointer',
              fontSize: '1rem'
            }}
          >
            Reload
          </button>
        </div>
      )
    }
    return this.props.children
  }
}

const rootEl = document.getElementById('root')

if (!rootEl) {
  document.body.innerHTML = '<p style="padding:24px;font-family:sans-serif">Error: #root element not found in index.html</p>'
} else {
  try {
    ReactDOM.createRoot(rootEl).render(
      <React.StrictMode>
        <RootErrorBoundary>
          <BrowserRouter basename={import.meta.env.BASE_URL}>
            <App />
          </BrowserRouter>
        </RootErrorBoundary>
      </React.StrictMode>
    )
  } catch (err) {
    rootEl.innerHTML = `<pre style="padding:24px;color:#c62828;font-family:monospace">Failed to start:\n${err?.message || err}</pre>`
  }
}

// Register service worker lazily (after first paint, never blocks render)
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    // Force unregister existing manual SW to clear potential conflicts
    navigator.serviceWorker.getRegistrations().then(registrations => {
      for (const registration of registrations) {
        registration.unregister()
      }
    })
  })
}
