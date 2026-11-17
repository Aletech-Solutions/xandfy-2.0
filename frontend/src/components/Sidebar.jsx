import { useNavigate, useLocation } from 'react-router-dom'
import { Box, Drawer, Typography } from '@mui/material'
import {
  HomeRounded,
  SearchRounded,
  LibraryMusicRounded,
  GraphicEqRounded,
  SmartDisplayRounded,
  SubscriptionsRounded,
  LogoutRounded,
  AddRounded,
  DownloadForOfflineRounded,
  AndroidRounded,
} from '@mui/icons-material'
import { useAuth } from '../contexts/AuthContext'
import { c } from './ui/tokens'

const drawerWidth = 240

const sections = [
  {
    title: null,
    items: [
      { text: 'Home', icon: HomeRounded, path: '/' },
      { text: 'Search', icon: SearchRounded, path: '/search' },
    ],
  },
  {
    title: 'Browse',
    items: [
      { text: 'Music', icon: GraphicEqRounded, path: '/music' },
      { text: 'Videos', icon: SmartDisplayRounded, path: '/videos' },
      { text: 'Channels', icon: SubscriptionsRounded, path: '/channels' },
    ],
  },
  {
    title: 'You',
    items: [
      { text: 'Library', icon: LibraryMusicRounded, path: '/library' },
      { text: 'Downloads', icon: DownloadForOfflineRounded, path: '/downloads' },
    ],
  },
]

const NavItem = ({ icon: Icon, text, active, onClick }) => (
  <Box
    onClick={onClick}
    tabIndex={0}
    role="link"
    aria-current={active ? 'page' : undefined}
    onKeyDown={(e) => e.key === 'Enter' && onClick()}
    sx={{
      display: 'flex',
      alignItems: 'center',
      gap: 1.75,
      height: 40,
      px: 1.5,
      mx: 1.5,
      borderRadius: '10px',
      cursor: 'pointer',
      color: active ? c.text : c.text2,
      backgroundColor: active ? 'rgba(255,255,255,0.08)' : 'transparent',
      fontSize: 14,
      fontWeight: active ? 600 : 500,
      transition: 'background-color .15s ease, color .15s ease',
      '&:hover': { backgroundColor: active ? 'rgba(255,255,255,0.1)' : 'rgba(255,255,255,0.05)', color: c.text },
      '&:focus-visible': { outline: `2px solid ${c.focus}`, outlineOffset: 1 },
    }}
  >
    <Icon sx={{ fontSize: 21, color: active ? c.accent : 'inherit' }} />
    {text}
  </Box>
)

const Sidebar = ({ isMobile, mobileOpen, onDrawerToggle }) => {
  const navigate = useNavigate()
  const location = useLocation()
  const { logout } = useAuth()

  const go = (path) => {
    navigate(path)
    if (isMobile) onDrawerToggle()
  }

  const isActive = (path) => (path === '/' ? location.pathname === '/' : location.pathname.startsWith(path))

  const drawerContent = (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%', py: 2 }}>
      {/* Logo */}
      <Box onClick={() => go('/')} sx={{ display: 'flex', alignItems: 'center', gap: 1.25, px: 3, mb: 2.5, cursor: 'pointer' }}>
        <Box
          sx={{
            width: 30,
            height: 30,
            borderRadius: '9px',
            background: `linear-gradient(135deg, ${c.accent} 0%, #fb7185 100%)`,
            display: 'grid',
            placeItems: 'center',
          }}
        >
          <GraphicEqRounded sx={{ fontSize: 19, color: '#fff' }} />
        </Box>
        <Typography sx={{ color: c.text, fontWeight: 800, letterSpacing: '-0.03em', fontSize: 19 }}>Xandfy</Typography>
      </Box>

      {/* Import: the main action */}
      <Box
        onClick={() => go('/import')}
        tabIndex={0}
        role="button"
        onKeyDown={(e) => e.key === 'Enter' && go('/import')}
        sx={{
          mx: 2.25,
          mb: 2,
          height: 40,
          borderRadius: '999px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 0.75,
          cursor: 'pointer',
          fontSize: 14,
          fontWeight: 600,
          color: location.pathname.startsWith('/import') ? '#0a0a0b' : c.text,
          backgroundColor: location.pathname.startsWith('/import') ? c.text : c.surface2,
          border: `1px solid ${c.border}`,
          transition: 'background-color .15s ease',
          '&:hover': { backgroundColor: location.pathname.startsWith('/import') ? '#fff' : c.surface3 },
          '&:focus-visible': { outline: `2px solid ${c.focus}`, outlineOffset: 2 },
        }}
      >
        <AddRounded sx={{ fontSize: 20 }} />
        Import
      </Box>

      <Box sx={{ flex: 1, overflowY: 'auto' }}>
        {sections.map((s, i) => (
          <Box key={i} sx={{ mb: 1.5 }}>
            {s.title && (
              <Typography sx={{ px: 3, pt: 1, pb: 0.75, fontSize: 11.5, fontWeight: 700, letterSpacing: '.08em', textTransform: 'uppercase', color: c.text3 }}>
                {s.title}
              </Typography>
            )}
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
              {s.items.map((it) => (
                <NavItem key={it.path} icon={it.icon} text={it.text} active={isActive(it.path)} onClick={() => go(it.path)} />
              ))}
            </Box>
          </Box>
        ))}
      </Box>

      <Box sx={{ borderTop: `1px solid ${c.border}`, pt: 1.5 }}>
        {/Android/i.test(navigator.userAgent) && !/XandfyApp\//.test(navigator.userAgent) && (
          <NavItem
            icon={AndroidRounded}
            text="Get the Android app"
            active={false}
            onClick={() => {
              window.location.href = `${window.location.protocol}//${window.location.hostname}:8550/app`
            }}
          />
        )}
        <NavItem
          icon={LogoutRounded}
          text="Log out"
          active={false}
          onClick={() => {
            logout()
            go('/login')
          }}
        />
      </Box>
    </Box>
  )

  const drawerSx = {
    '& .MuiDrawer-paper': {
      width: drawerWidth,
      boxSizing: 'border-box',
      backgroundColor: c.bg,
      borderRight: `1px solid ${c.border}`,
      backgroundImage: 'none',
    },
  }

  return isMobile ? (
    <Drawer
      variant="temporary"
      open={mobileOpen}
      onClose={onDrawerToggle}
      ModalProps={{ keepMounted: true }}
      sx={{ display: { xs: 'block', md: 'none' }, ...drawerSx }}
    >
      {drawerContent}
    </Drawer>
  ) : (
    <Drawer variant="permanent" sx={{ display: { xs: 'none', md: 'block' }, width: drawerWidth, flexShrink: 0, ...drawerSx }}>
      {drawerContent}
    </Drawer>
  )
}

export default Sidebar
