import { useNavigate, useLocation } from 'react-router-dom'
import {
  Box,
  Drawer,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Typography,
  Divider,
  IconButton,
  Tooltip,
} from '@mui/material'
import {
  Home as HomeIcon,
  Search as SearchIcon,
  LibraryMusic as LibraryIcon,
  VideoLibrary as ChannelsIcon,
  OndemandVideo as VideosIcon,
  Logout as LogoutIcon,
  GraphicEq,
  CloudDownload as ImportIcon,
} from '@mui/icons-material'
import { useAuth } from '../contexts/AuthContext'

const drawerWidth = 232

const Sidebar = ({ isMobile, mobileOpen, onDrawerToggle }) => {
  const navigate = useNavigate()
  const location = useLocation()
  const { logout } = useAuth()

  const menuItems = [
    { text: 'Home', icon: <HomeIcon fontSize="small" />, path: '/' },
    { text: 'Search', icon: <SearchIcon fontSize="small" />, path: '/search' },
    { text: 'Library', icon: <LibraryIcon fontSize="small" />, path: '/library' },
    { text: 'Music', icon: <GraphicEq fontSize="small" />, path: '/music' },
    { text: 'Videos', icon: <VideosIcon fontSize="small" />, path: '/videos' },
    { text: 'Channels', icon: <ChannelsIcon fontSize="small" />, path: '/channels' },
    { text: 'Import', icon: <ImportIcon fontSize="small" />, path: '/import', highlight: true },
  ]

  const handleNavigation = (path) => {
    navigate(path)
    if (isMobile) {
      onDrawerToggle()
    }
  }

  const handleLogout = () => {
    logout()
    navigate('/login')
    if (isMobile) {
      onDrawerToggle()
    }
  }

  const drawerContent = (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {/* Logo */}
      <Box sx={{ px: 3, py: 2.5 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <Box
            sx={{
              width: 30,
              height: 30,
              borderRadius: '8px',
              background: 'linear-gradient(135deg, #E53935 0%, #FF6F60 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 2px 8px rgba(229,57,53,0.4)',
              flexShrink: 0,
            }}
          >
            <GraphicEq sx={{ fontSize: 18, color: 'white' }} />
          </Box>
          <Typography
            variant="h6"
            sx={{
              color: '#f0f0f0',
              fontWeight: 700,
              letterSpacing: '-0.02em',
              fontSize: '1.15rem',
            }}
          >
            Xandfy
          </Typography>
        </Box>
      </Box>

      <Divider />

      {/* Navigation */}
      <List sx={{ pt: 1, pb: 1, flex: 1 }}>
        {menuItems.map((item) => {
          const isActive = location.pathname === item.path
          const isHighlight = item.highlight
          return (
            <ListItem key={item.text} disablePadding sx={{ display: 'block', px: isHighlight ? 1 : 0 }}>
              {isHighlight ? (
                <Box
                  onClick={() => handleNavigation(item.path)}
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 1.5,
                    px: 2,
                    py: 1.25,
                    mx: 0.5,
                    my: 0.75,
                    borderRadius: '8px',
                    cursor: 'pointer',
                    backgroundColor: isActive ? 'rgba(229,57,53,0.2)' : 'rgba(229,57,53,0.12)',
                    border: '1px solid rgba(229,57,53,0.3)',
                    transition: 'all 0.15s',
                    '&:hover': { backgroundColor: 'rgba(229,57,53,0.2)' },
                  }}
                >
                  <Box sx={{ color: '#E53935', display: 'flex', alignItems: 'center' }}>{item.icon}</Box>
                  <Typography sx={{ fontSize: '0.9rem', fontWeight: 600, color: '#E53935' }}>
                    {item.text}
                  </Typography>
                </Box>
              ) : (
                <ListItemButton
                  selected={isActive}
                  onClick={() => handleNavigation(item.path)}
                  sx={{ minHeight: 44 }}
                >
                  <ListItemIcon
                    sx={{
                      minWidth: 36,
                      color: isActive ? '#E53935' : '#909090',
                      transition: 'color 0.15s ease',
                    }}
                  >
                    {item.icon}
                  </ListItemIcon>
                  <ListItemText
                    primary={item.text}
                    primaryTypographyProps={{
                      fontSize: '0.9rem',
                      fontWeight: isActive ? 600 : 400,
                      color: isActive ? '#f0f0f0' : '#b0b0b0',
                    }}
                  />
                </ListItemButton>
              )}
            </ListItem>
          )
        })}
      </List>

      {/* Bottom actions */}
      <Box sx={{ px: 2, pb: 3, pt: 1 }}>
        <Divider sx={{ mb: 2 }} />
        <Tooltip title="Logout" placement="right">
          <ListItemButton
            onClick={handleLogout}
            sx={{
              borderRadius: 8,
              px: 1.5,
              py: 1,
              color: '#909090',
              transition: 'all 0.15s ease',
              '&:hover': {
                color: '#f0f0f0',
                backgroundColor: 'rgba(255,255,255,0.05)',
              },
            }}
          >
            <ListItemIcon sx={{ minWidth: 36, color: 'inherit' }}>
              <LogoutIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText
              primary="Logout"
              primaryTypographyProps={{ fontSize: '0.875rem', fontWeight: 400, color: 'inherit' }}
            />
          </ListItemButton>
        </Tooltip>
      </Box>
    </Box>
  )

  const drawerSx = {
    '& .MuiDrawer-paper': {
      width: drawerWidth,
      boxSizing: 'border-box',
      backgroundColor: '#0a0a0a',
      borderRight: '1px solid rgba(255,255,255,0.06)',
    },
  }

  return (
    <>
      {isMobile ? (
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
        <Drawer
          variant="permanent"
          sx={{ display: { xs: 'none', md: 'block' }, width: drawerWidth, flexShrink: 0, ...drawerSx }}
        >
          {drawerContent}
        </Drawer>
      )}
    </>
  )
}

export default Sidebar
