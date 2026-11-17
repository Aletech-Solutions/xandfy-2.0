import { useState } from 'react'
import { Box, Dialog, DialogTitle, DialogContent, DialogActions, Button, Typography } from '@mui/material'
import { AndroidRounded, VerifiedUserRounded, PhoneIphoneRounded, IosShareRounded } from '@mui/icons-material'

// Links to the two one-time setup files served by the Xandfy server (Caddy):
//   :8550/app  the Android app (APK)
//   :8550/ca   Xandfy's certificate (needed for offline mode in the browser)
const host = typeof window !== 'undefined' ? window.location.hostname : ''
export const APP_URL = `http://${host}:8550/app`
export const CA_URL = `http://${host}:8550/ca`
export const IOS_PROFILE_URL = `http://${host}:8550/ios`
export const SECURE_URL = `https://${host}:8549/`

export const isIOS = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
// Already running as an installed app (home-screen web app)
const isInstalled = () => window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true

const inAndroidApp = () => /XandfyApp\//.test(navigator.userAgent)
// On the HTTPS address with a working page, the certificate is already trusted
const caTrusted = () => window.location.protocol === 'https:' && window.isSecureContext

const Btn = ({ href, icon: Icon, children, primary, compact, onClick }) => (
  <Box
    component={href ? 'a' : 'button'}
    type={href ? undefined : 'button'}
    href={href}
    onClick={onClick}
    download={href ? true : undefined}
    sx={{
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 1,
      height: compact ? 38 : 42,
      px: compact ? 1.5 : 2,
      borderRadius: '999px',
      fontSize: compact ? 13.5 : 14,
      fontWeight: 600,
      textDecoration: 'none',
      whiteSpace: 'nowrap',
      color: primary ? '#0a0a0b' : '#f4f4f5',
      backgroundColor: primary ? '#f4f4f5' : '#1c1c21',
      border: `1px solid ${primary ? '#f4f4f5' : 'rgba(255,255,255,0.1)'}`,
      transition: 'background-color .15s ease',
      cursor: 'pointer',
      fontFamily: 'inherit',
      '&:hover': { backgroundColor: primary ? '#fff' : '#26262c' },
    }}
  >
    <Icon sx={{ fontSize: 19 }} />
    {children}
  </Box>
)

/**
 * layout: 'row' (Downloads / Login) or 'column' (sidebar, full width)
 */
const Step = ({ n, children }) => (
  <Box sx={{ display: 'flex', gap: 1.5, mb: 1.75 }}>
    <Box sx={{ width: 26, height: 26, borderRadius: '50%', flexShrink: 0, display: 'grid', placeItems: 'center', backgroundColor: '#26262c', color: '#f4f4f5', fontSize: 13, fontWeight: 700 }}>{n}</Box>
    <Typography component="div" sx={{ fontSize: 14, color: '#d4d4d8', lineHeight: 1.5, pt: 0.25 }}>{children}</Typography>
  </Box>
)

// Step-by-step: install Xandfy on an iPhone / iPad (Safari "Add to Home Screen")
export const IOSInstallDialog = ({ open, onClose }) => {
  const trusted = caTrusted()
  let n = 0
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>Install Xandfy on iPhone</DialogTitle>
      <DialogContent>
        {!trusted && (
          <>
            <Step n={++n}>
              In <b>Safari</b>, download the Xandfy profile:
              <Box sx={{ mt: 1 }}>
                <Btn href={IOS_PROFILE_URL} icon={VerifiedUserRounded} compact primary>
                  Download profile
                </Btn>
              </Box>
            </Step>
            <Step n={++n}>
              Open <b>Settings</b>, tap <b>Profile Downloaded</b> at the top, then <b>Install</b>.
            </Step>
            <Step n={++n}>
              Settings → General → About → <b>Certificate Trust Settings</b> → turn on <b>Caddy Local Authority</b>.
            </Step>
            <Step n={++n}>
              Open the secure address in Safari and log in:
              <Box sx={{ mt: 1 }}>
                <Btn href={SECURE_URL} icon={PhoneIphoneRounded} compact>
                  Open secure Xandfy
                </Btn>
              </Box>
            </Step>
          </>
        )}
        <Step n={++n}>
          Tap Share <IosShareRounded sx={{ fontSize: 17, verticalAlign: '-3px' }} /> → <b>Add to Home Screen</b> → Add.
        </Step>
        <Step n={++n}>
          Open Xandfy from the home screen once while on your home Wi-Fi. Then your downloads play offline.
        </Step>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Done</Button>
      </DialogActions>
    </Dialog>
  )
}

/**
 * layout: 'row' (Downloads / Login) or 'column' (sidebar, full width)
 */
const GetAppButtons = ({ layout = 'row', compact = false, sx }) => {
  const [iosOpen, setIosOpen] = useState(false)
  if (inAndroidApp() || isInstalled()) return null
  const ios = isIOS()
  const android = /Android/i.test(navigator.userAgent)
  const showCa = !caTrusted() && !ios
  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: layout === 'column' ? 'column' : 'row',
        flexWrap: 'wrap',
        gap: 1,
        '& > a, & > button': layout === 'column' ? { width: '100%' } : {},
        ...sx,
      }}
    >
      {ios ? (
        <Btn icon={PhoneIphoneRounded} primary compact={compact} onClick={() => setIosOpen(true)}>
          Install on iPhone
        </Btn>
      ) : (
        <Btn href={APP_URL} icon={AndroidRounded} primary compact={compact}>
          Get the Android app
        </Btn>
      )}
      {!ios && !android && (
        <Btn icon={PhoneIphoneRounded} compact={compact} onClick={() => setIosOpen(true)}>
          iPhone
        </Btn>
      )}
      {showCa && (
        <Btn href={CA_URL} icon={VerifiedUserRounded} compact={compact}>
          Install certificate
        </Btn>
      )}
      <IOSInstallDialog open={iosOpen} onClose={() => setIosOpen(false)} />
    </Box>
  )
}

export default GetAppButtons
