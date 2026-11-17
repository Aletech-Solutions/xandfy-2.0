import React, { useState, useEffect, useRef } from 'react'
import {
  Box,
  Typography,
  Card,
  CardContent,
  CircularProgress,
  Chip,
  Skeleton,
} from '@mui/material'
import {
  VideoLibrary,
  MusicNote,
  People as PeopleIcon,
  CheckCircle,
} from '@mui/icons-material'
import { useNavigate } from 'react-router-dom'
import api from '../api/axios'
import { useTVNavigation } from '../hooks/useTVNavigation'

const gradients = [
  'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
  'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)',
  'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)',
  'linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)',
  'linear-gradient(135deg, #fa709a 0%, #fee140 100%)',
  'linear-gradient(135deg, #30cfd0 0%, #330867 100%)',
  'linear-gradient(135deg, #a8edea 0%, #fed6e3 100%)',
  'linear-gradient(135deg, #ff9a9e 0%, #fecfef 100%)',
  'linear-gradient(135deg, #ffecd2 0%, #fcb69f 100%)',
  'linear-gradient(135deg, #ff6e7f 0%, #bfe9ff 100%)',
  'linear-gradient(135deg, #e0c3fc 0%, #8ec5fc 100%)',
  'linear-gradient(135deg, #f77062 0%, #fe5196 100%)',
  'linear-gradient(135deg, #fccb90 0%, #d57eeb 100%)',
  'linear-gradient(135deg, #e8198b 0%, #c7eafd 100%)',
  'linear-gradient(135deg, #96fbc4 0%, #f9f586 100%)',
]

const getGradient = (id) => gradients[id % gradients.length]

const PAGE_SIZE = 24

// TV-friendly category tab component
const CategoryTab = ({ label, icon, count, focused, selected, onClick, tabRef }) => {
  const Icon = icon
  return (
    <Box
      ref={tabRef}
      onClick={onClick}
      tabIndex={0}
      sx={{
        px: { xs: 2, sm: 2.5, md: 3 },
        py: { xs: 1.25, sm: 1.5 },
        cursor: 'pointer',
        backgroundColor: focused || selected ? '#E53935' : 'rgba(255,255,255,0.08)',
        borderRadius: '6px',
        transition: 'all 0.2s ease',
        outline: focused ? '3px solid #fff' : 'none',
        outlineOffset: '2px',
        transform: focused ? 'scale(1.05)' : 'scale(1)',
        boxShadow: focused ? '0 4px 20px rgba(229,57,53,0.4)' : 'none',
        display: 'flex',
        alignItems: 'center',
        gap: 1,
        '&:hover': {
          backgroundColor: focused || selected ? '#d32f2f' : 'rgba(255,255,255,0.12)',
        },
      }}
    >
      <Icon sx={{ fontSize: { xs: 18, sm: 20 }, color: '#fff' }} />
      <Typography
        variant="body1"
        sx={{
          color: '#fff',
          fontWeight: focused ? 700 : 500,
          fontSize: { xs: '0.95rem', sm: '1.1rem' },
          letterSpacing: '-0.01em',
          whiteSpace: 'nowrap',
        }}
      >
        {label} ({count})
      </Typography>
    </Box>
  )
}

// TV-friendly channel card component
const TVChannelCard = ({ channel, focused, onClick, cardRef, onSubscribe }) => {
  const [isSubscribed, setIsSubscribed] = useState(channel.is_subscribed)
  const [subscriberCount, setSubscriberCount] = useState(channel.subscriber_count)

  const handleSubscribeClick = async (e) => {
    e.stopPropagation()
    try {
      if (isSubscribed) {
        await api.delete(`/channels/${channel.id}/subscribe`)
        setIsSubscribed(false)
        setSubscriberCount(Math.max(0, subscriberCount - 1))
      } else {
        await api.post(`/channels/${channel.id}/subscribe`)
        setIsSubscribed(true)
        setSubscriberCount(subscriberCount + 1)
      }
      onSubscribe()
    } catch (err) {
      console.error('Error toggling subscription:', err)
    }
  }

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
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        '&:hover': {
          transform: focused ? 'scale(1.08)' : 'scale(1.02)',
        },
      }}
    >
      {/* Channel Banner */}
      <Box
        sx={{
          height: { xs: 120, sm: 150, md: 180 },
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: channel.cover_track_id ? '#1a1a1a' : getGradient(channel.id),
          position: 'relative',
          borderRadius: '8px 8px 0 0',
          overflow: 'hidden',
        }}
      >
        {channel.cover_track_id ? (
          <>
            <img
              loading="lazy"
              decoding="async"
              alt=""
              src={`${window.location.origin.replace(':8548', ':8547')}/tracks/${channel.cover_track_id}/thumbnail?token=${localStorage.getItem('token')}&w=480`}
              style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }}
            />
            <Box sx={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(0,0,0,0) 45%, rgba(0,0,0,0.55) 100%)' }} />
          </>
        ) : channel.channel_type === 'video' ? (
          <VideoLibrary
            sx={{
              fontSize: { xs: 48, sm: 60, md: 72 },
              color: 'rgba(255,255,255,0.85)',
              filter: 'drop-shadow(0 4px 12px rgba(0,0,0,0.4))',
            }}
          />
        ) : (
          <MusicNote
            sx={{
              fontSize: { xs: 48, sm: 60, md: 72 },
              color: 'rgba(255,255,255,0.85)',
              filter: 'drop-shadow(0 4px 12px rgba(0,0,0,0.4))',
            }}
          />
        )}

        {isSubscribed && (
          <Chip
            icon={<CheckCircle sx={{ color: 'white !important', fontSize: '16px !important' }} />}
            label="Subscribed"
            size="small"
            sx={{
              position: 'absolute',
              top: 12,
              right: 12,
              backgroundColor: 'rgba(229,57,53,0.95)',
              backdropFilter: 'blur(8px)',
              color: 'white',
              fontWeight: 700,
              fontSize: { xs: '0.7rem', sm: '0.85rem' },
              height: { xs: 24, sm: 28 },
            }}
          />
        )}
      </Box>

      {/* Channel Info */}
      <CardContent sx={{ flex: 1, display: 'flex', flexDirection: 'column', p: { xs: '14px !important', sm: '18px !important' } }}>
        <Typography
          variant="h6"
          sx={{
            fontWeight: 700,
            mb: 1.5,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            display: '-webkit-box',
            WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical',
            minHeight: '3em',
            color: '#f0f0f0',
            letterSpacing: '-0.02em',
            lineHeight: 1.3,
            fontSize: { xs: '0.95rem', sm: '1.1rem', md: '1.25rem' },
          }}
        >
          {channel.name}
        </Typography>

        <Box sx={{ display: 'flex', gap: 2, mb: 2, flexWrap: 'wrap' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, color: 'text.secondary' }}>
            <PeopleIcon sx={{ fontSize: { xs: 16, sm: 18 } }} />
            <Typography variant="body2" sx={{ fontSize: { xs: '0.8rem', sm: '0.95rem' }, fontWeight: 500 }}>
              {subscriberCount.toLocaleString()}
            </Typography>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, color: 'text.secondary' }}>
            {channel.channel_type === 'video' ? (
              <VideoLibrary sx={{ fontSize: { xs: 16, sm: 18 } }} />
            ) : (
              <MusicNote sx={{ fontSize: { xs: 16, sm: 18 } }} />
            )}
            <Typography variant="body2" sx={{ fontSize: { xs: '0.8rem', sm: '0.95rem' }, fontWeight: 500 }}>
              {channel.track_count}
            </Typography>
          </Box>
        </Box>

        {/* Subscribe Button */}
        <Box
          onClick={handleSubscribeClick}
          tabIndex={0}
          sx={{
            mt: 'auto',
            px: 2,
            py: { xs: 1, sm: 1.25 },
            borderRadius: '6px',
            textAlign: 'center',
            cursor: 'pointer',
            backgroundColor: isSubscribed ? 'transparent' : 'rgba(229,57,53,0.12)',
            border: isSubscribed ? '1px solid rgba(255,255,255,0.2)' : '1px solid rgba(229,57,53,0.5)',
            transition: 'background-color 0.15s ease, border-color 0.15s ease',
            '&:hover': {
              backgroundColor: isSubscribed ? 'rgba(255,255,255,0.08)' : '#E53935',
              borderColor: isSubscribed ? 'rgba(255,255,255,0.35)' : '#E53935',
            },
            '&:focus': {
              outline: '2px solid #fff',
              outlineOffset: '2px',
            },
          }}
        >
          <Typography
            variant="body1"
            sx={{
              color: '#fff',
              fontWeight: 600,
              fontSize: { xs: '0.85rem', sm: '0.9rem' },
              letterSpacing: '-0.01em',
            }}
          >
            {isSubscribed ? 'Unsubscribe' : 'Subscribe'}
          </Typography>
        </Box>
      </CardContent>
    </Card>
  )
}

// Loading skeleton for channel cards
const ChannelCardSkeleton = () => (
  <Box>
    <Skeleton
      variant="rectangular"
      sx={{
        height: { xs: 120, sm: 150, md: 180 },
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

const Channels = () => {
  const [channels, setChannels] = useState([])
  const [total, setTotal] = useState(0)
  const [musicTotal, setMusicTotal] = useState(0)
  const [videoTotal, setVideoTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [activeTab, setActiveTab] = useState(0)
  const [navigationMode, setNavigationMode] = useState('categories')
  const navigate = useNavigate()
  const categoryScrollRef = useRef(null)

  const channelType = activeTab === 0 ? 'music' : 'video'

  // Category tabs
  const categories = [
    { id: 'music', label: 'Music', icon: MusicNote, count: musicTotal },
    { id: 'video', label: 'Video', icon: VideoLibrary, count: videoTotal },
  ]

  useEffect(() => {
    fetchChannels()
  }, [activeTab])

  useEffect(() => {
    fetchTotals()
  }, [])

  const fetchChannels = async () => {
    try {
      setLoading(true)
      setError(null)
      const res = await api.get('/channels', {
        params: { limit: PAGE_SIZE, skip: 0, channel_type: channelType, sort_by: 'created_at' },
      })
      setChannels(res.data.items || [])
      setTotal(res.data.total || 0)
      if (activeTab === 0) setMusicTotal(res.data.total || 0)
      else setVideoTotal(res.data.total || 0)
    } catch (err) {
      console.error('Error fetching channels:', err)
      setError('Failed to load channels')
    } finally {
      setLoading(false)
    }
  }

  const fetchTotals = async () => {
    try {
      const [musicRes, videoRes] = await Promise.all([
        api.get('/channels', { params: { limit: 1, channel_type: 'music' } }),
        api.get('/channels', { params: { limit: 1, channel_type: 'video' } }),
      ])
      setMusicTotal(musicRes.data.total || 0)
      setVideoTotal(videoRes.data.total || 0)
    } catch (_) {}
  }

  const handleChannelClick = (channelId) => {
    navigate(`/channel/${channelId}`)
  }

  // Detect items per row based on screen size (mirrors the grid's responsive columns)
  const [itemsPerRow, setItemsPerRow] = useState(4)

  useEffect(() => {
    const updateItemsPerRow = () => {
      const width = window.innerWidth
      if (width < 600) setItemsPerRow(1) // xs
      else if (width < 900) setItemsPerRow(2) // sm
      else if (width < 1200) setItemsPerRow(3) // md
      else setItemsPerRow(4) // lg+
    }

    updateItemsPerRow()
    window.addEventListener('resize', updateItemsPerRow)
    return () => window.removeEventListener('resize', updateItemsPerRow)
  }, [])

  // Category navigation
  const categoryNav = useTVNavigation({
    totalItems: categories.length,
    onSelect: (index) => {
      setActiveTab(index)
      setNavigationMode('content')
    },
    enabled: navigationMode === 'categories',
    categoryMode: true,
  })

  // Content grid navigation
  const contentNav = useTVNavigation({
    itemsPerRow,
    totalItems: channels.length,
    onSelect: (index) => handleChannelClick(channels[index].id),
    enabled: navigationMode === 'content',
    initialFocus: 0,
  })

  // Handle navigation mode switching
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' || (e.key === 'ArrowUp' && navigationMode === 'content' && contentNav.focusedIndex < itemsPerRow)) {
        e.preventDefault()
        setNavigationMode('categories')
      } else if (e.key === 'ArrowDown' && navigationMode === 'categories') {
        e.preventDefault()
        setNavigationMode('content')
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [navigationMode, contentNav.focusedIndex, itemsPerRow])

  return (
    <Box
      sx={{
        minHeight: '100vh',
        backgroundColor: '#0f0f0f',
        pb: { xs: 15, sm: 14 },
      }}
    >
      {/* TV Header */}
      <Box
        sx={{
          px: { xs: 2, sm: 3, md: 4 },
          py: { xs: 2, sm: 2.5, md: 3 },
          display: 'flex',
          alignItems: 'center',
          gap: 2,
          borderBottom: '1px solid rgba(255,255,255,0.1)',
          mb: { xs: 2, sm: 2.5, md: 3 },
        }}
      >
        <VideoLibrary sx={{ fontSize: { xs: 32, sm: 36, md: 40 }, color: '#E53935' }} />
        <Box>
          <Typography
            sx={{
              fontWeight: 800,
              color: '#fff',
              letterSpacing: '-0.03em',
              fontSize: { xs: '1.5rem', sm: '1.75rem', md: '2.125rem' },
            }}
          >
            Channels
          </Typography>
          <Typography variant="body2" sx={{ color: 'text.secondary', fontSize: { xs: '0.85rem', sm: '1rem' }, mt: 0.5 }}>
            Discover and subscribe to your favorite channels
          </Typography>
        </Box>
      </Box>

      {/* Category Navigation */}
      <Box
        ref={categoryScrollRef}
        sx={{
          px: { xs: 2, sm: 3, md: 4 },
          mb: { xs: 2, sm: 3, md: 4 },
          display: 'flex',
          gap: { xs: 1.5, sm: 2 },
          overflowX: 'auto',
          overflowY: 'hidden',
          scrollbarWidth: 'none',
          '&::-webkit-scrollbar': { display: 'none' },
        }}
      >
        {categories.map((category, index) => (
          <CategoryTab
            key={category.id}
            label={category.label}
            icon={category.icon}
            count={category.count}
            focused={navigationMode === 'categories' && categoryNav.focusedIndex === index}
            selected={activeTab === index}
            onClick={() => {
              setActiveTab(index)
              setNavigationMode('content')
            }}
            tabRef={(el) => categoryNav.registerItem(index, el)}
          />
        ))}
      </Box>

      {/* Content Grid */}
      <Box sx={{ px: { xs: 2, sm: 3, md: 4 } }}>
        {loading ? (
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: {
                xs: 'repeat(1, 1fr)',
                sm: 'repeat(2, 1fr)',
                md: 'repeat(3, 1fr)',
                lg: 'repeat(4, 1fr)',
              },
              gap: { xs: 2, sm: 2.5, md: 3 },
            }}
          >
            {Array.from({ length: 12 }).map((_, i) => (
              <ChannelCardSkeleton key={i} />
            ))}
          </Box>
        ) : error ? (
          <Box sx={{ textAlign: 'center', py: { xs: 6, sm: 8 } }}>
            <Typography variant="h6" color="error" sx={{ fontSize: { xs: '1.15rem', sm: '1.5rem' } }}>
              {error}
            </Typography>
          </Box>
        ) : channels.length === 0 ? (
          <Box sx={{ textAlign: 'center', py: { xs: 6, sm: 8 } }}>
            {channelType === 'music' ? (
              <MusicNote sx={{ fontSize: { xs: 64, sm: 80 }, color: '#444', mb: 2 }} />
            ) : (
              <VideoLibrary sx={{ fontSize: { xs: 64, sm: 80 }, color: '#444', mb: 2 }} />
            )}
            <Typography variant="h5" color="text.secondary" gutterBottom sx={{ fontSize: { xs: '1.25rem', sm: '1.5rem' } }}>
              No {channelType} channels yet
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ fontSize: { xs: '0.95rem', sm: '1.1rem' } }}>
              Import content from YouTube to create channels
            </Typography>
          </Box>
        ) : (
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: {
                xs: 'repeat(1, 1fr)',
                sm: 'repeat(2, 1fr)',
                md: 'repeat(3, 1fr)',
                lg: 'repeat(4, 1fr)',
              },
              gap: { xs: 2, sm: 2.5, md: 3 },
            }}
          >
            {channels.map((channel, index) => (
              <TVChannelCard
                key={channel.id}
                channel={channel}
                focused={navigationMode === 'content' && contentNav.focusedIndex === index}
                onClick={() => handleChannelClick(channel.id)}
                cardRef={(el) => contentNav.registerItem(index, el)}
                onSubscribe={fetchChannels}
              />
            ))}
          </Box>
        )}
      </Box>

      {/* Navigation hint - Hide on mobile */}
      <Box className="tv-hint"
        sx={{
          display: { xs: 'none', md: 'block' },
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
        <Typography variant="caption" sx={{ color: '#909090', display: 'block', mb: 0.5, fontSize: '0.9rem' }}>
          Use arrow keys to navigate
        </Typography>
        <Typography variant="caption" sx={{ color: '#fff', fontWeight: 600, fontSize: '0.9rem' }}>
          Press Enter to select
        </Typography>
      </Box>
    </Box>
  )
}

export default Channels
