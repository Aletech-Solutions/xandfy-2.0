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
import { TabPill, PageHeader, c, focusRing, thumbUrl } from '../components/ui'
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

// Shared, restyled building blocks (components/ui)
const CategoryTab = (p) => <TabPill {...p} />

// Channel tile: round cover, name, count and a small subscribe pill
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
    <Box
      ref={cardRef}
      onClick={onClick}
      tabIndex={0}
      role="button"
      onKeyDown={(e) => e.key === 'Enter' && onClick?.()}
      sx={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        textAlign: 'center',
        gap: 1,
        height: '100%',
        p: { xs: 1.5, md: 2 },
        borderRadius: '16px',
        cursor: 'pointer',
        outline: 'none',
        transition: 'background-color .15s ease',
        '&:hover': { backgroundColor: c.surface },
        '&:hover .ch-art img': { transform: 'scale(1.05)' },
        ...focusRing(focused),
      }}
    >
      <Box
        className="ch-art"
        sx={{
          width: '78%',
          maxWidth: 150,
          aspectRatio: '1 / 1',
          borderRadius: '50%',
          overflow: 'hidden',
          display: 'grid',
          placeItems: 'center',
          background: channel.cover_track_id ? c.surface2 : getGradient(channel.id),
          boxShadow: '0 10px 30px rgba(0,0,0,0.35)',
          mb: 0.5,
        }}
      >
        {channel.cover_track_id ? (
          <img
            loading="lazy"
            decoding="async"
            alt=""
            src={thumbUrl(channel.cover_track_id, 320)}
            style={{ width: '100%', height: '100%', objectFit: 'cover', transition: 'transform .35s ease' }}
          />
        ) : channel.channel_type === 'video' ? (
          <VideoLibrary sx={{ fontSize: 44, color: 'rgba(255,255,255,0.85)' }} />
        ) : (
          <MusicNote sx={{ fontSize: 44, color: 'rgba(255,255,255,0.85)' }} />
        )}
      </Box>
      <Typography sx={{ fontWeight: 600, fontSize: 14.5, color: c.text, lineHeight: 1.3, overflow: 'hidden', textOverflow: 'ellipsis', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', wordBreak: 'break-word' }}>
        {channel.name}
      </Typography>
      <Typography sx={{ fontSize: 12.5, color: c.text2, mt: -0.75 }}>
        {channel.track_count} {channel.track_count === 1 ? 'item' : 'items'}
        {subscriberCount > 0 ? ` · ${subscriberCount} ${subscriberCount === 1 ? 'subscriber' : 'subscribers'}` : ''}
      </Typography>
      <Box
        onClick={handleSubscribeClick}
        tabIndex={0}
        role="button"
        sx={{
          mt: 'auto',
          height: 32,
          px: 1.75,
          display: 'inline-flex',
          alignItems: 'center',
          gap: 0.5,
          borderRadius: '999px',
          fontSize: 13,
          fontWeight: 600,
          color: isSubscribed ? c.text2 : '#0a0a0b',
          backgroundColor: isSubscribed ? c.surface2 : c.text,
          border: `1px solid ${isSubscribed ? c.border : c.text}`,
          transition: 'background-color .15s ease',
          '&:hover': { backgroundColor: isSubscribed ? c.surface3 : '#fff' },
        }}
      >
        {isSubscribed && <CheckCircle sx={{ fontSize: 15 }} />}
        {isSubscribed ? 'Subscribed' : 'Subscribe'}
      </Box>
    </Box>
  )
}


const ChannelCardSkeleton = () => (
  <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1, p: 2 }}>
    <Skeleton variant="circular" sx={{ width: '78%', maxWidth: 150, height: 'auto', aspectRatio: '1 / 1', bgcolor: c.surface2 }} />
    <Skeleton variant="text" width="70%" sx={{ bgcolor: c.surface2 }} />
    <Skeleton variant="rounded" width={90} height={32} sx={{ borderRadius: '999px', bgcolor: c.surface2 }} />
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
      // keep in sync with the grid columns below
      if (width < 600) setItemsPerRow(2) // xs
      else if (width < 900) setItemsPerRow(3) // sm
      else if (width < 1200) setItemsPerRow(4) // md
      else if (width < 1536) setItemsPerRow(5) // lg
      else setItemsPerRow(6) // xl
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
        backgroundColor: 'transparent',
        pb: { xs: 15, sm: 14 },
      }}
    >
      <PageHeader title="Channels" meta="Artists and creators in your library" />

      {/* Category Navigation */}
      <Box
        ref={categoryScrollRef}
        sx={{
          mb: { xs: 2.5, md: 3 },
          display: 'flex',
          gap: 1,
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
      <Box>
        {loading ? (
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: {
                xs: 'repeat(2, minmax(0,1fr))',
                sm: 'repeat(3, minmax(0,1fr))',
                md: 'repeat(4, minmax(0,1fr))',
                lg: 'repeat(5, minmax(0,1fr))',
                xl: 'repeat(6, minmax(0,1fr))',
              },
              gap: { xs: 1, md: 1.5 },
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
              <MusicNote sx={{ fontSize: { xs: 64, sm: 80 }, color: '#3f3f46', mb: 2 }} />
            ) : (
              <VideoLibrary sx={{ fontSize: { xs: 64, sm: 80 }, color: '#3f3f46', mb: 2 }} />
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
                xs: 'repeat(2, minmax(0,1fr))',
                sm: 'repeat(3, minmax(0,1fr))',
                md: 'repeat(4, minmax(0,1fr))',
                lg: 'repeat(5, minmax(0,1fr))',
                xl: 'repeat(6, minmax(0,1fr))',
              },
              gap: { xs: 1, md: 1.5 },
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
        <Typography variant="caption" sx={{ color: '#a1a1aa', display: 'block', mb: 0.5, fontSize: '0.9rem' }}>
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
