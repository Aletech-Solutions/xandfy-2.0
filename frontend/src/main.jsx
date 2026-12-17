import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './hooks/inputMode'
import './index.css'
import { adoptTokenFromHash, upgradeToHttps } from './offline/secure'
import { readTvParam } from './tv/detect'

readTvParam()
adoptTokenFromHash()
upgradeToHttps()

// Any image that fails to load (e.g. a thumbnail file that was deleted) is
// hidden instead of showing the browser's broken-image icon.
window.addEventListener(
  'error',
  (e) => {
    if (e.target && e.target.tagName === 'IMG') e.target.classList.add('img-broken')
  },
  true,
)

// Service worker = installable app that opens offline. Browsers only allow it
// on HTTPS (or localhost); over plain http://IP it is simply skipped.
if ('serviceWorker' in navigator && window.isSecureContext) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((e) => console.warn('SW registration failed', e))
  })
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
