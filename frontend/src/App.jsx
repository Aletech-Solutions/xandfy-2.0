import { lazy, Suspense } from 'react'
import { Box, CircularProgress } from '@mui/material'
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { ThemeProvider, CssBaseline } from '@mui/material'
import { AuthProvider } from './contexts/AuthContext'
import { PlayerProvider } from './contexts/PlayerContext'
import { OfflineProvider } from './contexts/OfflineContext'
import theme from './theme'
import Layout from './components/Layout'
const Login = lazy(() => import('./pages/Login.jsx'))
const Register = lazy(() => import('./pages/Register.jsx'))
const Home = lazy(() => import('./pages/Home.jsx'))
const Search = lazy(() => import('./pages/Search.jsx'))
const Artist = lazy(() => import('./pages/Artist.jsx'))
const Playlist = lazy(() => import('./pages/Playlist.jsx'))
const Library = lazy(() => import('./pages/Library.jsx'))
const ImportProgress = lazy(() => import('./pages/ImportProgress.jsx'))
const Import = lazy(() => import('./pages/Import.jsx'))
const Downloads = lazy(() => import('./pages/Downloads.jsx'))
const Channels = lazy(() => import('./pages/Channels.jsx'))
const Channel = lazy(() => import('./pages/Channel.jsx'))
const Videos = lazy(() => import('./pages/Videos.jsx'))
const Music = lazy(() => import('./pages/Music.jsx'))
const VideoPlayerPage = lazy(() => import('./pages/VideoPlayer.jsx'))
import ProtectedRoute from './components/ProtectedRoute'
import ErrorBoundary from './components/ErrorBoundary'
import { isTvMode, isTvPath, forceTvMode } from './tv/detect'
const TVShell = lazy(() => import('./tv/Shell.jsx'))
const TVLogin = lazy(() => import('./tv/pages/Login.jsx'))
const tvPage = (name) => lazy(() => import('./tv/pages/Browse.jsx').then((m) => ({ default: m[name] })))
const TVHome = tvPage('Home')
const TVMusic = tvPage('Music')
const TVVideos = tvPage('Videos')
const TVSearch = tvPage('Search')
const TVPlaylists = tvPage('Playlists')
const TVPlaylist = tvPage('Playlist')
const TVChannels = tvPage('Channels')
const TVChannel = tvPage('Channel')
const tvPlayerPage = (name) => lazy(() => import('./tv/pages/Player.jsx').then((m) => ({ default: m[name] })))
const TVNow = tvPlayerPage('Now')
const TVQueue = tvPlayerPage('Queue')
const TVWatch = tvPlayerPage('Watch')

// /tv (explicit entry) switches TV mode on for this tab and goes to the TV home at /
const TvEntry = () => {
  forceTvMode()
  return <Navigate to="/" replace />
}

// The TV UI is used on smart TVs (user agent), with ?tv=1, or under /tv/*
const TvRoutes = () => (
  <Routes>
    <Route path="/login" element={<TVLogin />} />
    <Route path="/register" element={<TVLogin />} />
    <Route path="/tv" element={<TvEntry />} />
    <Route
      path="/"
      element={
        <ProtectedRoute>
          <TVShell />
        </ProtectedRoute>
      }
    >
      <Route index element={<TVHome />} />
      <Route path="tv/music" element={<TVMusic />} />
      <Route path="tv/videos" element={<TVVideos />} />
      <Route path="tv/search" element={<TVSearch />} />
      <Route path="tv/playlists" element={<TVPlaylists />} />
      <Route path="tv/playlist/:id" element={<TVPlaylist />} />
      <Route path="tv/channels" element={<TVChannels />} />
      <Route path="tv/channel/:id" element={<TVChannel />} />
      <Route path="tv/now" element={<TVNow />} />
      <Route path="tv/queue" element={<TVQueue />} />
      <Route path="tv/watch/:id" element={<TVWatch />} />
    </Route>
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes>
)

const AppRoutes = () => {
  const { pathname } = useLocation()
  if (isTvPath(pathname)) forceTvMode()
  if (isTvMode() || isTvPath(pathname)) return <TvRoutes />
  return <DesktopRoutes />
}

const PageLoader = () => (
  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '60vh' }}>
    <CircularProgress sx={{ color: '#E53935' }} />
  </Box>
)

const DesktopRoutes = () => (
            <Routes>
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route
                path="/"
                element={
                  <ProtectedRoute>
                    <Layout />
                  </ProtectedRoute>
                }
              >
                <Route index element={<Home />} />
                <Route path="search" element={<Search />} />
                <Route path="library" element={<Library />} />
                <Route path="music" element={<Music />} />
                <Route path="videos" element={<Videos />} />
                <Route path="video/:id" element={<VideoPlayerPage />} />
                <Route path="channels" element={<Channels />} />
                <Route path="channel/:id" element={<Channel />} />
                <Route path="artist/:id" element={<Artist />} />
                <Route path="playlist/:id" element={<Playlist />} />
                <Route path="import" element={<Import />} />
                <Route path="downloads" element={<Downloads />} />
                <Route path="import/:jobId" element={<ImportProgress />} />
              </Route>
              <Route path="*" element={<Navigate to="/" />} />
            </Routes>
)

function App() {
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <AuthProvider>
        <OfflineProvider>
        <PlayerProvider>
          <Router>
            <ErrorBoundary>
            <Suspense fallback={<PageLoader />}>
            <AppRoutes />
            </Suspense>
            </ErrorBoundary>
          </Router>
        </PlayerProvider>
        </OfflineProvider>
      </AuthProvider>
    </ThemeProvider>
  )
}

export default App
