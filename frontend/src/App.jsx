import { lazy, Suspense } from 'react'
import { Box, CircularProgress } from '@mui/material'
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom'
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

const PageLoader = () => (
  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '60vh' }}>
    <CircularProgress sx={{ color: '#E53935' }} />
  </Box>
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
