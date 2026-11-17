import React, { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Box,
  Typography,
  Card,
  CardContent,
  Chip,
  Skeleton,
} from '@mui/material'
import {
  MusicNote,
  VideoLibrary,
  PlayArrow,
} from '@mui/icons-material'
import api from '../api/axios'
import { usePlayer } from '../contexts/PlayerContext'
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
]

const getGradient = (id) => gradients[id % gradients.length]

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

// Categories for TV navigation
const categories = [
  { id: 'featured', label: 'Featured', color: '#E53935' },
  { id: 'popular', label: 'Popular', color: '#909090' },
  { id: 'music', label: 'Music', color: '#909090' },
  { id: 'videos', label: 'Videos', color: '#909090' },
  { id: 'subscriptions', label: 'Subscriptions', color: '#909090' },
  { id: 'channels', label: 'Channels', color: '#909090' },
]

// TV-friendly category tab component
const CategoryTab = ({ category, focused, selected, onClick, tabRef }) => (
  <Box
    ref={tabRef}
    onClick={onClick}
    tabIndex={0}
    sx={{
      px: { xs: 2, sm: 2.5, md: 3 },
      py: { xs: 1, sm: 1.25, md: 1.5 },
      cursor: 'pointer',
      backgroundColor: focused || selected ? '#E53935' : 'rgba(255,255,255,0.08)',
      borderRadius: '6px',
      transition: 'all 0.2s ease',
      outline: focused ? '3px solid #fff' : 'none',
      outlineOffset: '2px',
      transform: focused ? 'scale(1.05)' : 'scale(1)',
      boxShadow: focused ? '0 4px 20px rgba(229,57,53,0.4)' : 'none',
      '&:hover': {
        backgroundColor: focused || selected ? '#d32f2f' : 'rgba(255,255,255,0.12)',
      },
    }}
  >
    <Typography
      sx={{
        color: '#fff',
        fontWeight: focused || selected ? 700 : 500,
        fontSize: { xs: '0.9rem', sm: '1rem', md: '1.1rem' },
        letterSpacing: '-0.01em',
        whiteSpace: 'nowrap',
      }}
    >
      {category.label}
    </Typography>
  </Box>
)

// TV-friendly content card component
const TVContentCard = ({ item, focused, onClick, cardRef, size = 'normal' }) => {
  const isVideo = item.media_type === 'video'
  const large = size === 'large'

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
          paddingTop: '56.25%',
          backgroundColor: '#0a0a0a',
          overflow: 'hidden',
          borderRadius: '8px 8px 0 0',
        }}
      >
        {item.thumbnail_path ? (
          <img
            loading="lazy"
            decoding="async"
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
              background: getGradient(item.id),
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
                fontSize: large ? 80 : 64,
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

      <CardContent sx={{ p: { xs: '12px !important', sm: '14px !important', md: '16px !important' } }}>
        <Typography
          variant={large ? 'h6' : 'body1'}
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
            minHeight: large ? '3.6em' : '2.6em',
            fontSize: { xs: '0.85rem', sm: '0.95rem', md: large ? '1.25rem' : '1rem' },
          }}
        >
          {item.title}
        </Typography>
        <Typography
          variant="body2"
          color="text.secondary"
          sx={{
            fontSize: { xs: '0.75rem', sm: '0.85rem', md: '0.95rem' },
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
            sx={{ fontSize: { xs: '0.7rem', sm: '0.75rem', md: '0.85rem' }, display: 'block', mt: 0.5 }}
          >
            {formatViews(item.views)} views
          </Typography>
        )}
      </CardContent>
    </Card>
  )
}

// Loading skeleton for TV cards
const TVCardSkeleton = ({ large = false }) => (
  <Box>
    <Skeleton
      variant="rectangular"
      sx={{
        paddingTop: '56.25%',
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

// Horizontal music card for dedicated music section
const MusicCard = ({ track, focused, onClick, cardRef }) => {
  const thumbnailUrl = getThumbnailUrl(track)

  return (
    <Box
      ref={cardRef}
      onClick={onClick}
      tabIndex={0}
      sx={{
        cursor: 'pointer',
        width: { xs: 200, sm: 240, md: 280 },
        flexShrink: 0,
        scrollSnapAlign: 'start',
        outline: 'none',
      }}
    >
      <Box
        sx={{
          backgroundColor: '#1a1a1a',
          border: focused ? '4px solid #E53935' : '4px solid transparent',
          borderRadius: '16px',
          transition: 'all 0.2s ease',
          transform: focused ? 'scale(1.05)' : 'scale(1)',
          boxShadow: focused
            ? '0 12px 40px rgba(229,57,53,0.6), 0 0 0 2px rgba(255,255,255,0.3)'
            : '0 4px 12px rgba(0,0,0,0.4)',
          overflow: 'hidden',
        }}
      >
        {/* Album art */}
        <Box
          sx={{
            position: 'relative',
            paddingTop: '100%',
            backgroundColor: '#0a0a0a',
            overflow: 'hidden',
          }}
        >
          {thumbnailUrl ? (
            <img
              loading="lazy"
              decoding="async"
              src={thumbnailUrl}
              alt={track.title}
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
                background: getGradient(track.id),
              }}
            >
              <MusicNote sx={{ fontSize: 72, color: 'rgba(255,255,255,0.7)' }} />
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
                backgroundColor: 'rgba(0,0,0,0.5)',
                animation: 'fadeIn 0.2s ease',
                '@keyframes fadeIn': {
                  from: { opacity: 0 },
                  to: { opacity: 1 },
                },
              }}
            >
              <PlayArrow
                sx={{
                  fontSize: 80,
                  color: 'white',
                  filter: 'drop-shadow(0 4px 16px rgba(0,0,0,0.8))',
                }}
              />
            </Box>
          )}

          {/* Duration badge */}
          {track.duration && (
            <Chip
              label={formatDuration(track.duration)}
              size="small"
              sx={{
                position: 'absolute',
                bottom: 12,
                right: 12,
                backgroundColor: 'rgba(0,0,0,0.85)',
                backdropFilter: 'blur(8px)',
                color: 'white',
                fontWeight: 700,
                fontSize: '0.85rem',
                height: 28,
              }}
            />
          )}
        </Box>

        {/* Track info */}
        <Box sx={{ p: 2.5 }}>
          <Typography
            sx={{
              fontWeight: 700,
              fontSize: '1.05rem',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              display: '-webkit-box',
              WebkitLineClamp: 2,
              WebkitBoxOrient: 'vertical',
              color: focused ? '#fff' : '#f0f0f0',
              letterSpacing: '-0.02em',
              lineHeight: 1.3,
              mb: 0.75,
              minHeight: '2.6em',
            }}
          >
            {track.title}
          </Typography>
          <Typography
            variant="body2"
            sx={{
              fontSize: '0.95rem',
              color: focused ? 'rgba(229,57,53,0.9)' : 'rgba(255,255,255,0.5)',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
              fontWeight: 600,
              transition: 'color 0.2s',
            }}
          >
            {track.artist?.name || 'Unknown Artist'}
          </Typography>
          {track.album && (
            <Typography
              variant="caption"
              sx={{
                fontSize: '0.8rem',
                color: 'rgba(255,255,255,0.35)',
                display: 'block',
                mt: 0.5,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {track.album.title}
            </Typography>
          )}
        </Box>
      </Box>
    </Box>
  )
}

// Main Home component
const Home = () => {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [selectedCategory, setSelectedCategory] = useState('featured')
  const [navigationMode, setNavigationMode] = useState('categories') // 'categories', 'content', or 'music-row'
  const { playTrack } = usePlayer()
  const navigate = useNavigate()
  const categoryScrollRef = useRef(null)
  const musicRowScrollRef = useRef(null)

  // Load data
  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true)
        const response = await api.get('/recommendations/homepage')
        setData(response.data)
      } catch (err) {
        console.error('Error loading homepage:', err)
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  // Combine all content items for the selected category
  const getContentForCategory = () => {
    if (!data) return []

    switch (selectedCategory) {
      case 'featured':
        return [
          ...(data.continue_listening || []),
          ...(data.recommended_tracks || []),
          ...(data.recommended_videos || []),
        ].slice(0, 24)
      case 'popular':
        return [...(data.recommended_tracks || []), ...(data.recommended_videos || [])].slice(0, 24)
      case 'music':
        return [
          ...(data.recommended_tracks || []).filter(t => t.media_type !== 'video'),
          ...(data.continue_listening || []).filter(t => t.media_type !== 'video')
        ].slice(0, 24)
      case 'videos':
        return [...(data.recommended_videos || [])].slice(0, 24)
      case 'subscriptions':
        return [...(data.subscribed_new || [])].slice(0, 24)
      default:
        return []
    }
  }

  const contentItems = getContentForCategory()

  // Get music tracks for dedicated section
  const musicTracks = data
    ? [...(data.recommended_tracks || []), ...(data.continue_listening || [])]
        .filter(t => t.media_type !== 'video')
        .slice(0, 12)
    : []

  // Category navigation
  const categoryNav = useTVNavigation({
    totalItems: categories.length,
    onSelect: (index) => {
      setSelectedCategory(categories[index].id)
      setNavigationMode('content')
    },
    enabled: navigationMode === 'categories',
    categoryMode: true,
  })

  // Music row navigation (horizontal)
  const musicRowNav = useTVNavigation({
    itemsPerRow: musicTracks.length,
    totalItems: musicTracks.length,
    onSelect: (index) => playTrack(musicTracks[index], musicTracks, index),
    enabled: navigationMode === 'music-row',
    initialFocus: 0,
  })

  // Content grid navigation (responsive - detect screen size)
  const [itemsPerRow, setItemsPerRow] = useState(4)

  useEffect(() => {
    const updateItemsPerRow = () => {
      const width = window.innerWidth
      if (width < 600) setItemsPerRow(2) // xs
      else if (width < 900) setItemsPerRow(3) // sm
      else if (width < 1536) setItemsPerRow(4) // md
      else setItemsPerRow(5) // lg
    }

    updateItemsPerRow()
    window.addEventListener('resize', updateItemsPerRow)
    return () => window.removeEventListener('resize', updateItemsPerRow)
  }, [])

  const contentNav = useTVNavigation({
    itemsPerRow,
    totalItems: contentItems.length,
    onSelect: (index) => handlePlay(contentItems[index]),
    enabled: navigationMode === 'content',
    initialFocus: 0,
  })

  // Handle navigation mode switching
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        setNavigationMode('categories')
      } else if (e.key === 'ArrowUp') {
        if (navigationMode === 'content' && contentNav.focusedIndex < 4) {
          e.preventDefault()
          setNavigationMode(musicTracks.length > 0 ? 'music-row' : 'categories')
        } else if (navigationMode === 'music-row') {
          e.preventDefault()
          setNavigationMode('categories')
        }
      } else if (e.key === 'ArrowDown') {
        if (navigationMode === 'categories') {
          e.preventDefault()
          setNavigationMode(musicTracks.length > 0 ? 'music-row' : 'content')
        } else if (navigationMode === 'music-row') {
          e.preventDefault()
          setNavigationMode('content')
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [navigationMode, contentNav.focusedIndex, musicTracks.length])

  const handlePlay = (item) => {
    if (item.media_type === 'video') {
      navigate(`/video/${item.id}`)
    } else {
      playTrack(item, contentItems, contentItems.indexOf(item))
    }
  }

  return (
    <Box
      sx={{
        minHeight: '100vh',
        backgroundColor: '#0f0f0f',
        pb: { xs: 15, sm: 14 },
      }}
    >
      {/* Header with Logo */}
      <Box
        sx={{
          px: { xs: 2, sm: 3, md: 4 },
          py: { xs: 2, sm: 2.5, md: 3 },
          display: 'flex',
          alignItems: 'center',
          gap: 2,
          borderBottom: '1px solid rgba(255,255,255,0.1)',
          mb: { xs: 2, sm: 2.5, md: 3 },
          display: { xs: 'none', md: 'flex' },
        }}
      >
        <VideoLibrary sx={{ fontSize: { xs: 32, sm: 36, md: 40 }, color: '#E53935' }} />
        <Typography
          sx={{
            fontWeight: 800,
            color: '#fff',
            letterSpacing: '-0.03em',
            fontSize: { xs: '1.5rem', sm: '1.75rem', md: '2.125rem' },
          }}
        >
          Xandfy
        </Typography>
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
            category={{
              ...category,
              color: category.id === selectedCategory ? '#E53935' : '#909090',
            }}
            focused={navigationMode === 'categories' && categoryNav.focusedIndex === index}
            selected={category.id === selectedCategory}
            onClick={() => {
              setSelectedCategory(category.id)
              setNavigationMode('content')
            }}
            tabRef={(el) => categoryNav.registerItem(index, el)}
          />
        ))}
      </Box>

      {/* Music Section - Horizontal Scroll */}
      {!loading && musicTracks.length > 0 && (
        <Box sx={{ mb: 5 }}>
          <Box
            sx={{
              px: { xs: 2, sm: 3, md: 4 },
              mb: 2.5,
              display: 'flex',
              alignItems: 'center',
              gap: 2,
            }}
          >
            <MusicNote sx={{ fontSize: { xs: 26, sm: 29, md: 32 }, color: '#E53935' }} />
            <Typography
              sx={{
                fontWeight: 800,
                color: '#fff',
                letterSpacing: '-0.03em',
                fontSize: { xs: '1.2rem', sm: '1.4rem', md: '1.5rem' },
              }}
            >
              Music for You
            </Typography>
          </Box>
          <Box
            ref={musicRowScrollRef}
            sx={{
              px: { xs: 2, sm: 3, md: 4 },
              display: 'flex',
              gap: { xs: 2, sm: 2.5, md: 3 },
              overflowX: 'auto',
              overflowY: 'hidden',
              scrollbarWidth: 'none',
              scrollSnapType: 'x mandatory',
              pb: 2,
              '&::-webkit-scrollbar': { display: 'none' },
            }}
          >
            {musicTracks.map((track, index) => (
              <MusicCard
                key={`music-${track.id}`}
                track={track}
                focused={navigationMode === 'music-row' && musicRowNav.focusedIndex === index}
                onClick={() => playTrack(track, musicTracks, index)}
                cardRef={(el) => musicRowNav.registerItem(index, el)}
              />
            ))}
          </Box>
        </Box>
      )}

      {/* Content Grid */}
      <Box sx={{ px: { xs: 2, sm: 3, md: 4 } }}>
        {!loading && contentItems.length > 0 && (
          <Typography
            sx={{
              fontWeight: 800,
              color: '#fff',
              letterSpacing: '-0.03em',
              fontSize: { xs: '1.2rem', sm: '1.4rem', md: '1.5rem' },
              mb: 2.5,
            }}
          >
            {categories.find((c) => c.id === selectedCategory)?.label || 'For you'}
          </Typography>
        )}
        {loading ? (
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: {
                xs: 'repeat(2, 1fr)',
                sm: 'repeat(3, 1fr)',
                md: 'repeat(4, 1fr)',
                lg: 'repeat(5, 1fr)',
              },
              gap: { xs: 2, sm: 2.5, md: 3 },
            }}
          >
            {Array.from({ length: 12 }).map((_, i) => (
              <TVCardSkeleton key={i} large={i === 0} />
            ))}
          </Box>
        ) : contentItems.length > 0 ? (
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: {
                xs: 'repeat(2, 1fr)',
                sm: 'repeat(3, 1fr)',
                md: 'repeat(4, 1fr)',
                lg: 'repeat(5, 1fr)',
              },
              gap: { xs: 2, sm: 2.5, md: 3 },
            }}
          >
            {contentItems.map((item, index) => (
              <TVContentCard
                key={`${item.id}-${index}`}
                item={item}
                focused={navigationMode === 'content' && contentNav.focusedIndex === index}
                onClick={() => handlePlay(item)}
                cardRef={(el) => contentNav.registerItem(index, el)}
                size={index === 0 ? 'large' : 'normal'}
              />
            ))}
          </Box>
        ) : (
          <Box
            sx={{
              textAlign: 'center',
              py: { xs: 6, sm: 8 },
            }}
          >
            <Typography variant="h5" color="text.secondary" sx={{ fontSize: { xs: '1.25rem', sm: '1.5rem' } }}>
              No content available for this category
            </Typography>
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
        <Typography variant="caption" sx={{ color: '#909090', display: 'block', mb: 0.5 }}>
          Use arrow keys to navigate
        </Typography>
        <Typography variant="caption" sx={{ color: '#fff', fontWeight: 600 }}>
          Press Enter to select
        </Typography>
      </Box>
    </Box>
  )
}

export default Home
