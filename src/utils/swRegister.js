// Service Worker Registration
export async function registerSW() {
  if ('serviceWorker' in navigator) {
    try {
      const registration = await navigator.serviceWorker.register('/sw.js', {
        scope: '/'
      })

      registration.addEventListener('updatefound', () => {
        const newWorker = registration.installing
        newWorker.addEventListener('statechange', () => {
          if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
            showUpdateAvailable()
          }
        })
      })

      console.log('[SW] Service Worker registered:', registration.scope)
      return registration
    } catch (error) {
      console.error('[SW] Registration failed:', error)
    }
  }
}

function showUpdateAvailable() {
  const event = new CustomEvent('sw-update-available')
  window.dispatchEvent(event)
}

export function onSWUpdateAvailable(callback) {
  window.addEventListener('sw-update-available', callback)
  return () => window.removeEventListener('sw-update-available', callback)
}