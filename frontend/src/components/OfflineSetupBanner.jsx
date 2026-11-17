import { useEffect, useState } from 'react'
import { Box } from '@mui/material'
import { WifiOffRounded, CloseRounded } from '@mui/icons-material'
import { offlineState } from '../offline/secure'
import { isIOS, IOSInstallDialog } from './GetAppButtons'

// Shown on the plain http address when the HTTPS address isn't trusted yet:
// explains the one-time step that makes offline mode possible.
const OfflineSetupBanner = () => {
  const [show, setShow] = useState(offlineState.httpsTrusted === false)
  const [hidden, setHidden] = useState(() => {
    try {
      return sessionStorage.getItem('xandfy-offline-banner') === 'hidden'
    } catch {
      return false
    }
  })
  useEffect(() => {
    const on = () => setShow(offlineState.httpsTrusted === false)
    window.addEventListener('xandfy-offline-check', on)
    return () => window.removeEventListener('xandfy-offline-check', on)
  }, [])
  const [iosOpen, setIosOpen] = useState(false)
  if (!show || hidden) return null
  const host = window.location.hostname
  const android = /Android/i.test(navigator.userAgent)
  return (
    <Box sx={{ flexShrink: 0, display: 'flex', alignItems: 'center', gap: 1.25, px: 2, py: 1, fontSize: 13.5, color: '#bfdbfe', backgroundColor: 'rgba(59,130,246,0.12)', borderBottom: '1px solid rgba(59,130,246,0.25)' }}>
      <WifiOffRounded sx={{ fontSize: 18, flexShrink: 0 }} />
      <Box sx={{ flex: 1, minWidth: 0 }}>
        Offline mode isn't available on this address.{' '}
        {isIOS() ? (
          <>
            <span onClick={() => setIosOpen(true)} style={{ color: '#fff', fontWeight: 700, textDecoration: 'underline', cursor: 'pointer' }}>
              See how to install on iPhone
            </span>
            .
            <IOSInstallDialog open={iosOpen} onClose={() => setIosOpen(false)} />
          </>
        ) : android ? (
          <>
            Easiest: <a href={`http://${host}:8550/app`} style={{ color: '#fff', fontWeight: 700 }}>install the Android app</a>. Or{' '}
          </>
        ) : null}
        {!isIOS() && (
          <>
            <a href={`http://${host}:8550/ca`} style={{ color: '#fff', fontWeight: 700 }}>trust Xandfy's certificate</a> once, then open{' '}
            <a href={`https://${host}:8549`} style={{ color: '#fff', fontWeight: 700 }}>the secure address</a>.
          </>
        )}
      </Box>
      <CloseRounded
        sx={{ fontSize: 18, cursor: 'pointer', flexShrink: 0 }}
        onClick={() => {
          setHidden(true)
          try {
            sessionStorage.setItem('xandfy-offline-banner', 'hidden')
          } catch {
            /* ignore */
          }
        }}
      />
    </Box>
  )
}

export default OfflineSetupBanner
