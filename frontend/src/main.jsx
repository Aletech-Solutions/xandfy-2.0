import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './hooks/inputMode'
import './index.css'

// Any image that fails to load (e.g. a thumbnail file that was deleted) is
// hidden instead of showing the browser's broken-image icon.
window.addEventListener(
  'error',
  (e) => {
    if (e.target && e.target.tagName === 'IMG') e.target.classList.add('img-broken')
  },
  true,
)

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
