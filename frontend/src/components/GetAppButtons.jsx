import { Box } from '@mui/material'
import { AndroidRounded, VerifiedUserRounded } from '@mui/icons-material'

// Links to the two one-time setup files served by the Xandfy server (Caddy):
//   :8550/app  the Android app (APK)
//   :8550/ca   Xandfy's certificate (needed for offline mode in the browser)
const host = typeof window !== 'undefined' ? window.location.hostname : ''
export const APP_URL = `http://${host}:8550/app`
export const CA_URL = `http://${host}:8550/ca`

const inAndroidApp = () => /XandfyApp\//.test(navigator.userAgent)
// On the HTTPS address with a working page, the certificate is already trusted
const caTrusted = () => window.location.protocol === 'https:' && window.isSecureContext

const Btn = ({ href, icon: Icon, children, primary, compact }) => (
  <Box
    component="a"
    href={href}
    download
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
const GetAppButtons = ({ layout = 'row', compact = false, sx }) => {
  if (inAndroidApp()) return null
  const showCa = !caTrusted()
  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: layout === 'column' ? 'column' : 'row',
        flexWrap: 'wrap',
        gap: 1,
        '& > a': layout === 'column' ? { width: '100%' } : {},
        ...sx,
      }}
    >
      <Btn href={APP_URL} icon={AndroidRounded} primary compact={compact}>
        Get the Android app
      </Btn>
      {showCa && (
        <Btn href={CA_URL} icon={VerifiedUserRounded} compact={compact}>
          Install certificate
        </Btn>
      )}
    </Box>
  )
}

export default GetAppButtons
