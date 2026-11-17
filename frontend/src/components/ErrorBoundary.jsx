import { Component } from 'react'

// Shows a readable message instead of a blank (black) screen when a page
// crashes, with a way out.
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { error: null }
  }

  static getDerivedStateFromError(error) {
    return { error }
  }

  componentDidCatch(error, info) {
    console.error('Xandfy crashed:', error, info?.componentStack)
  }

  render() {
    if (!this.state.error) return this.props.children
    const msg = String(this.state.error?.message || this.state.error)
    const chunk = /dynamically imported module|Loading chunk|Importing a module script failed/i.test(msg)
    return (
      <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24, background: '#0a0a0b', color: '#f4f4f5', fontFamily: 'Inter, system-ui, sans-serif' }}>
        <div style={{ maxWidth: 420, textAlign: 'center' }}>
          <div style={{ fontSize: 22, fontWeight: 800, marginBottom: 8 }}>Something went wrong</div>
          <div style={{ color: '#a1a1aa', fontSize: 14, marginBottom: 20 }}>
            {chunk ? 'Xandfy was updated or the connection dropped. Reload to get the latest version.' : 'This page hit an error. Reloading usually fixes it.'}
          </div>
          <button
            onClick={() => window.location.reload()}
            style={{ background: '#ef4444', color: '#fff', border: 0, borderRadius: 999, padding: '10px 22px', fontSize: 15, fontWeight: 600, cursor: 'pointer' }}
          >
            Reload
          </button>
          <div style={{ marginTop: 16, color: '#52525b', fontSize: 12, wordBreak: 'break-word' }}>{msg}</div>
        </div>
      </div>
    )
  }
}
