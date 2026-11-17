import { useState, Suspense, useEffect } from 'react'
import { Outlet, useNavigate, useLocation } from 'react-router-dom'
import { useOffline } from '../contexts/OfflineContext'
import OfflineSetupBanner from './OfflineSetupBanner'
import { Box, useMediaQuery, useTheme, IconButton, CircularProgress, Typography } from '@mui/material'
import { Menu as MenuIcon, Search as SearchIcon, GraphicEq, CloudOffRounded } from '@mui/icons-material'
import Sidebar from './Sidebar'
import { c } from './ui/tokens'
import Player from './Player'
import VideoPlayer from './VideoPlayer'

const Layout = () => {
  const theme = useTheme()
  const isMobile = useMediaQuery(theme.breakpoints.down('md'))
  const [mobileOpen, setMobileOpen] = useState(false)
  const navigate = useNavigate()
  const location = useLocation()
  const { online } = useOffline()

  // Opened without a connection: go straight to what works offline
  useEffect(() => {
    if (!online && location.pathname === '/') navigate('/downloads', { replace: true })
  }, [online])

  const handleDrawerToggle = () => {
    setMobileOpen(!mobileOpen)
  }

  return (
    <Box sx={{ display: 'flex', height: '100vh', flexDirection: 'column', backgroundColor: c.bg }}>
      <Box sx={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
        <Sidebar
          isMobile={isMobile}
          mobileOpen={mobileOpen}
          onDrawerToggle={handleDrawerToggle}
        />
        <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
        {isMobile && (
          <Box
            component="header"
            sx={{
              height: 56,
              flexShrink: 0,
              display: 'flex',
              alignItems: 'center',
              gap: 1,
              px: 1,
              backgroundColor: 'rgba(10,10,11,0.92)',
              backdropFilter: 'blur(12px)',
              borderBottom: '1px solid rgba(255,255,255,0.06)',
              zIndex: 1100,
            }}
          >
            <IconButton onClick={handleDrawerToggle} aria-label="Open menu" sx={{ color: '#f4f4f5' }}>
              <MenuIcon />
            </IconButton>
            <Box
              onClick={() => navigate('/')}
              sx={{ display: 'flex', alignItems: 'center', gap: 1, cursor: 'pointer', flex: 1, minWidth: 0 }}
            >
              <Box
                sx={{
                  width: 26,
                  height: 26,
                  borderRadius: '7px',
                  background: `linear-gradient(135deg, ${c.accent} 0%, #fb7185 100%)`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <GraphicEq sx={{ fontSize: 16, color: '#fff' }} />
              </Box>
              <Typography sx={{ fontWeight: 800, fontSize: '1.1rem', letterSpacing: '-0.02em', color: '#fff' }}>Xandfy</Typography>
            </Box>
            <IconButton onClick={() => navigate('/search')} aria-label="Search" sx={{ color: '#f4f4f5' }}>
              <SearchIcon />
            </IconButton>
          </Box>
        )}
        <OfflineSetupBanner />
        {!online && (
          <Box
            role="status"
            sx={{
              flexShrink: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 1,
              px: 2,
              py: 0.9,
              fontSize: 13.5,
              color: '#fde68a',
              backgroundColor: 'rgba(251,191,36,0.1)',
              borderBottom: '1px solid rgba(251,191,36,0.2)',
            }}
          >
            <CloudOffRounded sx={{ fontSize: 18 }} />
            You're offline. Your downloads still play.
            {location.pathname !== '/downloads' && (
              <Box component="span" onClick={() => navigate('/downloads')} sx={{ fontWeight: 700, textDecoration: 'underline', cursor: 'pointer' }}>
                Open downloads
              </Box>
            )}
          </Box>
        )}
        <Box
          component="main"
          sx={{
            flex: 1,
            overflowY: 'auto',
            overflowX: 'hidden',
            backgroundColor: c.bg,
                        px: { xs: 2, sm: 3, md: 4, xl: 5 },
            pt: { xs: 2, sm: 3, md: 4 },
            pb: { xs: '112px', sm: '100px', md: '100px' },
          }}
        >
          {/* Pages load on demand; this boundary keeps the sidebar and the
              player mounted (music keeps playing) while a page loads. */}
          <Suspense
            fallback={
              <Box sx={{ display: 'flex', justifyContent: 'center', pt: 12 }}>
                <CircularProgress size={28} sx={{ color: c.accent }} />
              </Box>
            }
          >
            <Outlet />
          </Suspense>
        </Box>
        </Box>
      </Box>


      <Player onMenuClick={handleDrawerToggle} isMobile={isMobile} />
      <VideoPlayer />
    </Box>
  )
}

export default Layout
