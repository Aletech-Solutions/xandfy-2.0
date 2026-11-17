import { useState, Suspense } from 'react'
import { Outlet } from 'react-router-dom'
import { Box, useMediaQuery, useTheme, IconButton, Fab, CircularProgress } from '@mui/material'
import { Menu as MenuIcon } from '@mui/icons-material'
import Sidebar from './Sidebar'
import Player from './Player'
import VideoPlayer from './VideoPlayer'

const Layout = () => {
  const theme = useTheme()
  const isMobile = useMediaQuery(theme.breakpoints.down('md'))
  const [mobileOpen, setMobileOpen] = useState(false)

  const handleDrawerToggle = () => {
    setMobileOpen(!mobileOpen)
  }

  return (
    <Box sx={{ display: 'flex', height: '100vh', flexDirection: 'column', backgroundColor: '#0f0f0f' }}>
      <Box sx={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
        <Sidebar
          isMobile={isMobile}
          mobileOpen={mobileOpen}
          onDrawerToggle={handleDrawerToggle}
        />
        <Box
          component="main"
          sx={{
            flex: 1,
            overflowY: 'auto',
            overflowX: 'hidden',
            backgroundColor: '#0f0f0f',
            borderLeft: { md: '1px solid rgba(255,255,255,0.06)' },
            p: { xs: 2, sm: 2.5, md: 3 },
            pb: { xs: '112px', sm: '100px', md: '100px' },
          }}
        >
          {/* Pages load on demand; this boundary keeps the sidebar and the
              player mounted (music keeps playing) while a page loads. */}
          <Suspense
            fallback={
              <Box sx={{ display: 'flex', justifyContent: 'center', pt: 12 }}>
                <CircularProgress sx={{ color: '#E53935' }} />
              </Box>
            }
          >
            <Outlet />
          </Suspense>
        </Box>
      </Box>

      {/* Floating Menu Button for Mobile */}
      {isMobile && (
        <Fab
          onClick={handleDrawerToggle}
          sx={{
            position: 'fixed',
            top: 16,
            left: 16,
            backgroundColor: 'rgba(12, 12, 12, 0.9)',
            backdropFilter: 'blur(12px)',
            color: '#f0f0f0',
            width: 48,
            height: 48,
            zIndex: 1100,
            border: '1px solid rgba(255,255,255,0.1)',
            boxShadow: '0 4px 20px rgba(0,0,0,0.5)',
            '&:hover': {
              backgroundColor: '#E53935',
              color: '#fff',
              transform: 'scale(1.05)',
            },
            transition: 'all 0.2s ease',
          }}
        >
          <MenuIcon />
        </Fab>
      )}

      <Player onMenuClick={handleDrawerToggle} isMobile={isMobile} />
      <VideoPlayer />
    </Box>
  )
}

export default Layout
