import { useState, useEffect, useRef } from 'react'
import {
  Box,
  Typography,
  Button,
  CircularProgress,
  Card,
  CardContent,
  Chip,
  Skeleton,
} from '@mui/material'
import {
  VideoLibrary,
  People as PeopleIcon,
  CheckCircle,
  MusicNote,
  PlayArrow,
} from '@mui/icons-material'
import { useParams, useNavigate } from 'react-router-dom'
import { MediaCard, CardSkeleton, MediaGrid, TabPill, PageHeader, SectionTitle, c } from '../components/ui'
import { thumbUrl } from '../components/ui'
import { useGridColumns } from '../components/ui'
import api from '../api/axios'
import { usePlayer } from '../contexts/PlayerContext'
import { useTVNavigation } from '../hooks/useTVNavigation'

// Same gradients as Channels page
const gradients = [
  'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
  'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)',
  'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)',
  'linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)',
  'linear-gradient(135deg, #fa709a 0%, #fee140 100%)',
  'linear-gradient(135deg, #30cfd0 0%, #330867 100%)',
  'linear-gradient(135deg, #a8edea 0%, #fed6e3 100%)',
  'linear-gradient(135deg, #ff9a9e 0%, #fecfef 100%, #ffdde1 100%)',
  'linear-gradient(135deg, #ffecd2 0%, #fcb69f 100%)',
  'linear-gradient(135deg, #ff6e7f 0%, #bfe9ff 100%)',
  'linear-gradient(135deg, #e0c3fc 0%, #8ec5fc 100%)',
  'linear-gradient(135deg, #f77062 0%, #fe5196 100%)',
  'linear-gradient(135deg, #fccb90 0%, #d57eeb 100%)',
  'linear-gradient(135deg, #e8198b 0%, #c7eafd 100%)',
  'linear-gradient(135deg, #96fbc4 0%, #f9f586 100%)',
]

const getGradientForItem = (id) => {
  return gradients[id % gradients.length]
}

const getThumbnailUrl = (track) => {
  if (!track?.thumbnail_path) return null
  const backendUrl = window.location.origin.replace(':8548', ':8547')
  const token = localStorage.getItem('token')
  return `${backendUrl}/tracks/${track.id}/thumbnail?token=${token}&w=480`
}

// Utility functions
const formatDuration = (seconds) => {
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = Math.floor(seconds % 60)
  if (h > 0) return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
  return `${m}:${s.toString().padStart(2, '0')}`
}

const formatViews = (views) => {
  if (views >= 1000000) return `${(views / 1000000).toFixed(1)}M`
  if (views >= 1000) return `${(views / 1000).toFixed(1)}K`
  return views
}

// Shared, restyled building blocks (components/ui)
const TVTab = (p) => <TabPill {...p} />
const TVTrackCard = ({ item, ...p }) => <MediaCard item={item} aspect="video" {...p} />
const TVCardSkeleton = () => <CardSkeleton aspect="video" />

const Channel = () => {
  const gridColumns = useGridColumns()
  const { id } = useParams()
  const navigate = useNavigate()
  const [channel, setChannel] = useState(null)
  const [audioTracks, setAudioTracks] = useState([])
  const [videoTracks, setVideoTracks] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [currentTab, setCurrentTab] = useState(0)
  const [navigationMode, setNavigationMode] = useState('header') // 'header', 'tabs', or 'tracks'
  const { playTrack } = usePlayer()
  const subscribeButtonRef = useRef(null)

  useEffect(() => {
    fetchChannelData()
  }, [id])

  const fetchChannelData = async () => {
    try {
      setLoading(true)

      // Fetch channel info
      const channelResponse = await api.get(`/channels/${id}`)
      setChannel(channelResponse.data)

      // Fetch audio tracks
      const audioResponse = await api.get(`/channels/${id}/tracks`, {
        params: { media_type: 'audio', limit: 100 }
      })
      setAudioTracks(audioResponse.data.items || [])

      // Fetch video tracks
      const videoResponse = await api.get(`/channels/${id}/tracks`, {
        params: { media_type: 'video', limit: 100 }
      })
      setVideoTracks(videoResponse.data.items || [])

    } catch (err) {
      console.error('Error fetching channel data:', err)
      setError('Failed to load channel')
    } finally {
      setLoading(false)
    }
  }

  const handleSubscribe = async () => {
    try {
      await api.post(`/channels/${id}/subscribe`)
      setChannel({ ...channel, is_subscribed: true, subscriber_count: channel.subscriber_count + 1 })
    } catch (err) {
      console.error('Error subscribing:', err)
    }
  }

  const handleUnsubscribe = async () => {
    try {
      await api.delete(`/channels/${id}/subscribe`)
      setChannel({ ...channel, is_subscribed: false, subscriber_count: Math.max(0, channel.subscriber_count - 1) })
    } catch (err) {
      console.error('Error unsubscribing:', err)
    }
  }

  // Get current tracks based on selected tab
  const currentTracks = currentTab === 0 ? audioTracks : videoTracks

  // Tabs data
  const tabs = [
    { label: 'Audio', icon: <MusicNote sx={{ fontSize: 28 }} />, count: audioTracks.length },
    { label: 'Video', icon: <VideoLibrary sx={{ fontSize: 28 }} />, count: videoTracks.length },
  ]

  // Tab navigation
  const tabNav = useTVNavigation({
    totalItems: tabs.length,
    onSelect: (index) => {
      setCurrentTab(index)
      setNavigationMode('tracks')
    },
    enabled: navigationMode === 'tabs',
    categoryMode: true,
  })

  // Track grid navigation (4 items per row)
  const trackNav = useTVNavigation({
    itemsPerRow: gridColumns,
    totalItems: currentTracks.length,
    onSelect: (index) => handlePlay(currentTracks[index]),
    enabled: navigationMode === 'tracks',
    initialFocus: 0,
  })

  // Handle navigation mode switching
  useEffect(() => {
    const handleKeyDown = (e) => {
      // From header to tabs
      if (e.key === 'ArrowDown' && navigationMode === 'header') {
        e.preventDefault()
        setNavigationMode('tabs')
      }
      // From tabs to tracks
      else if (e.key === 'ArrowDown' && navigationMode === 'tabs') {
        e.preventDefault()
        setNavigationMode('tracks')
      }
      // From tabs back to header
      else if (e.key === 'ArrowUp' && navigationMode === 'tabs') {
        e.preventDefault()
        setNavigationMode('header')
        if (subscribeButtonRef.current) {
          subscribeButtonRef.current.focus()
        }
      }
      // From tracks back to tabs
      else if (e.key === 'ArrowUp' && navigationMode === 'tracks' && trackNav.focusedIndex < 4) {
        e.preventDefault()
        setNavigationMode('tabs')
      }
      // Escape to go back
      else if (e.key === 'Escape') {
        e.preventDefault()
        if (navigationMode === 'tracks') {
          setNavigationMode('tabs')
        } else if (navigationMode === 'tabs') {
          setNavigationMode('header')
          if (subscribeButtonRef.current) {
            subscribeButtonRef.current.focus()
          }
        } else {
          navigate('/channels')
        }
      }
      // Enter on subscribe button
      else if (e.key === 'Enter' && navigationMode === 'header' && document.activeElement === subscribeButtonRef.current) {
        e.preventDefault()
        channel.is_subscribed ? handleUnsubscribe() : handleSubscribe()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [navigationMode, trackNav.focusedIndex, channel, navigate])

  // Auto-focus subscribe button on mount
  useEffect(() => {
    if (!loading && subscribeButtonRef.current) {
      setTimeout(() => {
        subscribeButtonRef.current.focus()
      }, 100)
    }
  }, [loading])

  const handlePlay = (item) => {
    if (item.media_type === 'video') {
      navigate(`/video/${item.id}`)
    } else {
      playTrack(item, currentTracks, currentTracks.indexOf(item))
    }
  }

  if (loading) {
    return (
      <Box
        sx={{
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          minHeight: '100vh',
          backgroundColor: 'transparent',
        }}
      >
        <CircularProgress sx={{ color: '#ef4444' }} />
      </Box>
    )
  }

  if (error || !channel) {
    return (
      <Box
        sx={{
          minHeight: '100vh',
          backgroundColor: 'transparent',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          px: 4,
        }}
      >
        <Typography variant="h5" sx={{ color: '#ef4444', mb: 3, fontSize: '1.5rem' }}>
          {error || 'Channel not found'}
        </Typography>
        <Button
          variant="contained"
          onClick={() => navigate('/channels')}
          sx={{
            mt: 2,
            minHeight: 56,
            px: 4,
            fontSize: '1.2rem',
            fontWeight: 700,
            backgroundColor: '#ef4444',
            '&:hover': {
              backgroundColor: '#dc2626',
            },
          }}
        >
          Back to Channels
        </Button>
      </Box>
    )
  }

  return (
    <Box
      sx={{
        pb: { xs: 15, sm: 14 },
      }}
    >
      {/* Channel header: soft banner from the cover art, avatar, name, subscribe */}
      <Box
        sx={{
          position: 'relative',
          height: { xs: 120, md: 200 },
          borderRadius: '20px',
          overflow: 'hidden',
          mb: { xs: -5, md: -7 },
          background: channel.cover_track_id ? c.surface2 : getGradientForItem(channel.id),
        }}
      >
        {channel.cover_track_id && (
          <img
            alt=""
            src={thumbUrl(channel.cover_track_id, 640)}
            style={{ width: '100%', height: '100%', objectFit: 'cover', filter: 'blur(28px) saturate(1.3)', transform: 'scale(1.3)', opacity: 0.75 }}
          />
        )}
        <Box sx={{ position: 'absolute', inset: 0, background: `linear-gradient(180deg, rgba(10,10,11,0) 30%, ${c.bg} 100%)` }} />
      </Box>

      <Box
        sx={{
          position: 'relative',
          display: 'flex',
          alignItems: { xs: 'flex-start', sm: 'flex-end' },
          flexDirection: { xs: 'column', sm: 'row' },
          gap: { xs: 2, sm: 3 },
          px: { xs: 1, md: 3 },
          mb: { xs: 3, md: 4 },
        }}
      >
        <Box
          sx={{
            width: { xs: 88, md: 128 },
            height: { xs: 88, md: 128 },
            borderRadius: '50%',
            overflow: 'hidden',
            flexShrink: 0,
            border: `4px solid ${c.bg}`,
            backgroundColor: c.surface2,
            display: 'grid',
            placeItems: 'center',
          }}
        >
          {channel.cover_track_id ? (
            <img alt="" src={thumbUrl(channel.cover_track_id, 320)} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          ) : (
            <VideoLibrary sx={{ fontSize: 44, color: c.text3 }} />
          )}
        </Box>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography component="h1" sx={{ fontSize: { xs: 26, md: 36 }, fontWeight: 800, letterSpacing: '-0.035em', lineHeight: 1.1, color: c.text, wordBreak: 'break-word' }}>
            {channel.name}
          </Typography>
          <Typography sx={{ mt: 0.75, fontSize: 14, color: c.text2 }}>
            {channel.subscriber_count} {channel.subscriber_count === 1 ? 'subscriber' : 'subscribers'} · {channel.track_count}{' '}
            {channel.track_count === 1 ? 'item' : 'items'}
          </Typography>
          {channel.description && !/^Channel for /.test(channel.description) && (
            <Typography sx={{ mt: 1, fontSize: 14, color: c.text2, maxWidth: 680 }}>{channel.description}</Typography>
          )}
        </Box>
        <Button
          ref={subscribeButtonRef}
          variant={channel.is_subscribed ? 'outlined' : 'contained'}
          onClick={channel.is_subscribed ? handleUnsubscribe : handleSubscribe}
          startIcon={channel.is_subscribed ? <CheckCircle /> : null}
          tabIndex={0}
          sx={{
            height: 42,
            px: 2.5,
            fontSize: 14.5,
            color: channel.is_subscribed ? c.text : '#0a0a0b',
            backgroundColor: channel.is_subscribed ? 'transparent' : c.text,
            borderColor: c.borderStrong,
            '&:hover': { backgroundColor: channel.is_subscribed ? 'rgba(255,255,255,0.06)' : '#fff', borderColor: c.borderStrong },
            outline: navigationMode === 'header' ? `2px solid ${c.focus}` : 'none',
            outlineOffset: 3,
          }}
        >
          {channel.is_subscribed ? 'Subscribed' : 'Subscribe'}
        </Button>
      </Box>

      {/* Tabs */}
      <Box
        sx={{
          mb: { xs: 2.5, md: 3 },
          display: 'flex',
          gap: 1,
          overflowX: 'auto',
          scrollbarWidth: 'none',
        }}
      >
        {tabs.map((tab, index) => (
          <TVTab
            selected={currentTab === index}
            key={index}
            label={tab.label}
            icon={tab.icon}
            count={tab.count}
            focused={navigationMode === 'tabs' && tabNav.focusedIndex === index}
            onClick={() => {
              setCurrentTab(index)
              setNavigationMode('tracks')
            }}
            tabRef={(el) => tabNav.registerItem(index, el)}
          />
        ))}
      </Box>

      {/* Track Grid */}
      <Box>
        {currentTracks.length > 0 ? (
          <MediaGrid aspect="video">
            {currentTracks.map((track, index) => (
              <TVTrackCard
                key={`${track.id}-${index}`}
                item={track}
                focused={navigationMode === 'tracks' && trackNav.focusedIndex === index}
                onClick={() => handlePlay(track)}
                cardRef={(el) => trackNav.registerItem(index, el)}
              />
            ))}
          </MediaGrid>
        ) : (
          <Box
            sx={{
              textAlign: 'center',
              py: 8,
            }}
          >
            {currentTab === 0 ? (
              <>
                <MusicNote sx={{ fontSize: 80, color: '#303030', mb: 2 }} />
                <Typography variant="h5" color="text.secondary" sx={{ fontSize: '1.5rem' }}>
                  No audio tracks yet
                </Typography>
              </>
            ) : (
              <>
                <VideoLibrary sx={{ fontSize: 80, color: '#303030', mb: 2 }} />
                <Typography variant="h5" color="text.secondary" sx={{ fontSize: '1.5rem' }}>
                  No videos yet
                </Typography>
              </>
            )}
          </Box>
        )}
      </Box>

      {/* Navigation Hints */}
      <Box className="tv-hint"
        sx={{
          position: 'fixed',
          bottom: 20,
          right: 20,
          backgroundColor: 'rgba(0,0,0,0.8)',
          backdropFilter: 'blur(10px)',
          px: 3,
          py: 2,
          borderRadius: '12px',
          border: '1px solid rgba(255,255,255,0.1)',
        }}
      >
        <Typography variant="caption" sx={{ color: '#a1a1aa', display: 'block', mb: 0.5 }}>
          {navigationMode === 'header'
            ? 'Press ↓ to navigate tabs'
            : navigationMode === 'tabs'
            ? 'Press ↓ to view tracks • ↑ for subscribe'
            : 'Press ↑/↓/←/→ to navigate • ESC for tabs'}
        </Typography>
        <Typography variant="caption" sx={{ color: '#fff', fontWeight: 600 }}>
          Press Enter to select
        </Typography>
      </Box>
    </Box>
  )
}

export default Channel
