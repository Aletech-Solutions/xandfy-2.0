import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom'
import { ThemeProvider, CssBaseline } from '@mui/material'
import { AuthProvider } from './contexts/AuthContext'
import { PlayerProvider } from './contexts/PlayerContext'
import theme from './theme'
import Layout from './components/Layout'
import Login from './pages/Login.jsx'
import Register from './pages/Register.jsx'
import Home from './pages/Home.jsx'
import Search from './pages/Search.jsx'
import Artist from './pages/Artist.jsx'
import Playlist from './pages/Playlist.jsx'
import Library from './pages/Library.jsx'
import ImportProgress from './pages/ImportProgress.jsx'
import Import from './pages/Import.jsx'
import Channels from './pages/Channels.jsx'
import Channel from './pages/Channel.jsx'
import Videos from './pages/Videos.jsx'
import Music from './pages/Music.jsx'
import VideoPlayerPage from './pages/VideoPlayer.jsx'
import ProtectedRoute from './components/ProtectedRoute'

function App() {
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <AuthProvider>
        <PlayerProvider>
          <Router>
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
                <Route path="import/:jobId" element={<ImportProgress />} />
              </Route>
              <Route path="*" element={<Navigate to="/" />} />
            </Routes>
          </Router>
        </PlayerProvider>
      </AuthProvider>
    </ThemeProvider>
  )
}

export default App
