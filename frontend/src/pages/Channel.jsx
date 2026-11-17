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
  return `${backendUrl}/tracks/${track.id}/thumbnail?token=${token}`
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

// TV-friendly tab component
const TVTab = ({ label, icon, count, focused, onClick, tabRef }) => (
  <Box
    ref={tabRef}
    onClick={onClick}
    tabIndex={0}
    sx={{
      px: 4,
      py: 2,
      cursor: 'pointer',
      backgroundColor: focused ? '#E53935' : 'rgba(255,255,255,0.08)',
      borderRadius: '8px',
      transition: 'all 0.2s ease',
      outline: focused ? '3px solid #fff' : 'none',
      outlineOffset: '2px',
      transform: focused ? 'scale(1.05)' : 'scale(1)',
      boxShadow: focused ? '0 4px 20px rgba(229,57,53,0.4)' : 'none',
      display: 'flex',
      alignItems: 'center',
      gap: 1.5,
      '&:hover': {
        backgroundColor: focused ? '#E53935' : 'rgba(255,255,255,0.12)',
      },
    }}
  >
    {icon}
    <Typography
      variant="body1"
      sx={{
        color: '#fff',
        fontWeight: focused ? 700 : 500,
        fontSize: '1.2rem',
        letterSpacing: '-0.01em',
        whiteSpace: 'nowrap',
      }}
    >
      {label} ({count})
    </Typography>
  </Box>
)

// TV-friendly content card component
const TVTrackCard = ({ item, focused, onClick, cardRef }) => {
  const isVideo = item.media_type === 'video'

  return (
    <Card
      ref={cardRef}
      onClick={onClick}
      tabIndex={0}
      sx={{
        cursor: 'pointer',
        backgroundColor: '#1a1a1a',
        border: focused ? '4px solid #E53935' : '4px solid transparent',
        borderRadius: '12px',
        transition: 'all 0.2s ease',
        transform: focused ? 'scale(1.08)' : 'scale(1)',
        boxShadow: focused
          ? '0 8px 32px rgba(229,57,53,0.5), 0 0 0 2px rgba(255,255,255,0.3)'
          : '0 2px 8px rgba(0,0,0,0.3)',
        outline: 'none',
        '&:hover': {
          transform: focused ? 'scale(1.08)' : 'scale(1.02)',
        },
      }}
    >
      <Box
        sx={{
          position: 'relative',
          paddingTop: isVideo ? '56.25%' : '100%',
          backgroundColor: '#0a0a0a',
          overflow: 'hidden',
          borderRadius: '8px 8px 0 0',
        }}
      >
        {item.thumbnail_path ? (
          <img
            src={getThumbnailUrl(item)}
            alt={item.title}
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              width: '100%',
              height: '100%',
              objectFit: 'cover',
            }}
          />
        ) : (
          <Box
            sx={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: getGradientForItem(item.id),
            }}
          >
            {isVideo ? (
              <VideoLibrary sx={{ fontSize: 64, color: 'rgba(255,255,255,0.6)' }} />
            ) : (
              <MusicNote sx={{ fontSize: 56, color: 'rgba(255,255,255,0.6)' }} />
            )}
          </Box>
        )}

        {/* Play overlay */}
        {focused && (
          <Box
            sx={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: 'rgba(0,0,0,0.4)',
              animation: 'fadeIn 0.2s ease',
              '@keyframes fadeIn': {
                from: { opacity: 0 },
                to: { opacity: 1 },
              },
            }}
          >
            <PlayArrow
              sx={{
                fontSize: 64,
                color: 'white',
                filter: 'drop-shadow(0 4px 12px rgba(0,0,0,0.8))',
              }}
            />
          </Box>
        )}

        {/* Resolution badge for videos */}
        {isVideo && item.resolution && (
          <Chip
            label={item.resolution}
            size="small"
            sx={{
              position: 'absolute',
              bottom: 10,
              right: 10,
              backgroundColor: 'rgba(0,0,0,0.8)',
              backdropFilter: 'blur(4px)',
              color: 'white',
              fontWeight: 700,
              fontSize: '0.85rem',
              height: 28,
            }}
          />
        )}

        {/* Duration badge */}
        {item.duration && (
          <Chip
            label={formatDuration(item.duration)}
            size="small"
            sx={{
              position: 'absolute',
              bottom: 10,
              left: 10,
              backgroundColor: 'rgba(0,0,0,0.8)',
              backdropFilter: 'blur(4px)',
              color: 'white',
              fontWeight: 600,
              fontSize: '0.8rem',
              height: 26,
            }}
          />
        )}
      </Box>

      <CardContent sx={{ p: '16px !important' }}>
        <Typography
          variant="body1"
          sx={{
            fontWeight: 700,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            display: '-webkit-box',
            WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical',
            color: '#f0f0f0',
            letterSpacing: '-0.02em',
            lineHeight: 1.3,
            mb: 0.5,
            minHeight: '2.6em',
          }}
        >
          {item.title}
        </Typography>
        <Typography
          variant="body2"
          color="text.secondary"
          sx={{
            fontSize: '0.95rem',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {item.artist?.name || item.channel?.name || 'Unknown'}
        </Typography>
        {item.views && (
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ fontSize: '0.85rem', display: 'block', mt: 0.5 }}
          >
            {formatViews(item.views)} views
          </Typography>
        )}
      </CardContent>
    </Card>
  )
}

// Loading skeleton for TV cards
const TVCardSkeleton = () => (
  <Box>
    <Skeleton
      variant="rectangular"
      sx={{
        paddingTop: '100%',
        borderRadius: '12px',
        backgroundColor: 'rgba(255,255,255,0.05)',
      }}
    />
    <Skeleton
      variant="text"
      width="90%"
      height={32}
      sx={{ mt: 2, backgroundColor: 'rgba(255,255,255,0.05)' }}
    />
    <Skeleton
      variant="text"
      width="60%"
      height={24}
      sx={{ backgroundColor: 'rgba(255,255,255,0.05)' }}
    />
  </Box>
)

const Channel = () => {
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
    itemsPerRow: 4,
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
          backgroundColor: '#0f0f0f',
        }}
      >
        <CircularProgress sx={{ color: '#E53935' }} />
      </Box>
    )
  }

  if (error || !channel) {
    return (
      <Box
        sx={{
          minHeight: '100vh',
          backgroundColor: '#0f0f0f',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          px: 4,
        }}
      >
        <Typography variant="h5" sx={{ color: '#E53935', mb: 3, fontSize: '1.5rem' }}>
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
            backgroundColor: '#E53935',
            '&:hover': {
              backgroundColor: '#c62828',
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
        minHeight: '100vh',
        backgroundColor: '#0f0f0f',
        pb: { xs: 15, sm: 14 },
      }}
    >
      {/* Channel Banner */}
      <Box
        sx={{
          height: 280,
          background: getGradientForItem(channel.id),
          position: 'relative',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          mb: 4,
          borderBottom: '4px solid rgba(255,255,255,0.1)',
        }}
      >
        <VideoLibrary
          sx={{
            fontSize: 120,
            color: 'rgba(255, 255, 255, 0.9)',
          }}
        />

        {/* Subscribed Badge */}
        {channel.is_subscribed && (
          <Chip
            icon={<CheckCircle sx={{ color: 'white !important', fontSize: 24 }} />}
            label="Subscribed"
            sx={{
              position: 'absolute',
              top: 24,
              right: 24,
              backgroundColor: '#FF0000',
              color: 'white',
              fontWeight: 700,
              fontSize: '1.1rem',
              height: 42,
              px: 2,
            }}
          />
        )}
      </Box>

      {/* Channel Info & Subscribe Button */}
      <Box sx={{ px: 4, mb: 4 }}>
        <Box sx={{ display: 'flex', gap: 4, alignItems: 'flex-start' }}>
          <Box sx={{ flex: 1 }}>
            <Typography
              variant="h3"
              sx={{
                fontWeight: 800,
                color: '#fff',
                mb: 2,
                letterSpacing: '-0.03em',
              }}
            >
              {channel.name}
            </Typography>

            {channel.description && (
              <Typography
                variant="h6"
                color="text.secondary"
                sx={{
                  mb: 3,
                  fontSize: '1.2rem',
                  lineHeight: 1.5,
                }}
              >
                {channel.description}
              </Typography>
            )}

            {/* Stats */}
            <Box sx={{ display: 'flex', gap: 4, color: '#909090' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <PeopleIcon sx={{ fontSize: 32 }} />
                <Typography variant="h6" sx={{ fontSize: '1.2rem', fontWeight: 600 }}>
                  {channel.subscriber_count} {channel.subscriber_count === 1 ? 'subscriber' : 'subscribers'}
                </Typography>
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <MusicNote sx={{ fontSize: 32 }} />
                <Typography variant="h6" sx={{ fontSize: '1.2rem', fontWeight: 600 }}>
                  {channel.track_count} {channel.track_count === 1 ? 'track' : 'tracks'}
                </Typography>
              </Box>
            </Box>
          </Box>

          {/* Subscribe Button */}
          <Button
            ref={subscribeButtonRef}
            variant={channel.is_subscribed ? "outlined" : "contained"}
            size="large"
            onClick={channel.is_subscribed ? handleUnsubscribe : handleSubscribe}
            tabIndex={0}
            sx={{
              textTransform: 'none',
              fontWeight: 700,
              fontSize: '1.3rem',
              minWidth: 200,
              minHeight: 64,
              px: 4,
              backgroundColor: channel.is_subscribed ? 'transparent' : '#E53935',
              borderColor: channel.is_subscribed ? '#E53935' : 'transparent',
              borderWidth: 3,
              color: 'white',
              transition: 'all 0.2s ease',
              outline: navigationMode === 'header' ? '3px solid #fff' : 'none',
              outlineOffset: '2px',
              transform: navigationMode === 'header' ? 'scale(1.05)' : 'scale(1)',
              boxShadow: navigationMode === 'header'
                ? '0 4px 20px rgba(229,57,53,0.4)'
                : 'none',
              '&:hover': {
                backgroundColor: channel.is_subscribed ? 'rgba(229,57,53,0.1)' : '#c62828',
                borderColor: '#E53935',
              },
            }}
          >
            {channel.is_subscribed ? 'Unsubscribe' : 'Subscribe'}
          </Button>
        </Box>
      </Box>

      {/* Tabs */}
      <Box
        sx={{
          px: 4,
          mb: 4,
          display: 'flex',
          gap: 2,
        }}
      >
        {tabs.map((tab, index) => (
          <TVTab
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
      <Box sx={{ px: 4 }}>
        {currentTracks.length > 0 ? (
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: 'repeat(4, 1fr)',
              gap: 3,
            }}
          >
            {currentTracks.map((track, index) => (
              <TVTrackCard
                key={`${track.id}-${index}`}
                item={track}
                focused={navigationMode === 'tracks' && trackNav.focusedIndex === index}
                onClick={() => handlePlay(track)}
                cardRef={(el) => trackNav.registerItem(index, el)}
              />
            ))}
          </Box>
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
      <Box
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
        <Typography variant="caption" sx={{ color: '#909090', display: 'block', mb: 0.5 }}>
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
