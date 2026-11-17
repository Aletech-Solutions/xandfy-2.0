import React, { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { MediaCard, CardSkeleton, MediaGrid, TabPill, PageHeader, SectionTitle } from '../components/ui'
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
  { id: 'featured', label: 'Featured', color: '#ef4444' },
  { id: 'popular', label: 'Popular', color: '#a1a1aa' },
  { id: 'music', label: 'Music', color: '#a1a1aa' },
  { id: 'videos', label: 'Videos', color: '#a1a1aa' },
  { id: 'subscriptions', label: 'Subscriptions', color: '#a1a1aa' },
  { id: 'channels', label: 'Channels', color: '#a1a1aa' },
]

// Shared, restyled building blocks (components/ui)
const CategoryTab = ({ category, ...p }) => <TabPill label={category.label} {...p} />
const TVContentCard = ({ item, size, ...p }) => <MediaCard item={item} aspect="video" {...p} />
const TVCardSkeleton = () => <CardSkeleton aspect="video" />
const MusicCard = ({ track, ...p }) => (
  <MediaCard item={track} aspect="square" width={{ xs: 148, sm: 172, md: 190 }} {...p} />
)

const greeting = () => {
  const h = new Date().getHours()
  return h < 5 ? 'Good night' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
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
        pb: { xs: 15, sm: 14 },
      }}
    >
      <PageHeader title={greeting()} meta="Pick up where you left off, or find something new." />

      {/* Category Navigation */}
      <Box
        ref={categoryScrollRef}
        sx={{
          mb: { xs: 3, md: 4 },
          mx: { xs: -2, sm: 0 },
          px: { xs: 2, sm: 0 },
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
            category={{
              ...category,
              color: category.id === selectedCategory ? '#ef4444' : '#a1a1aa',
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
        <Box sx={{ mb: { xs: 4, md: 5 } }}>
          <SectionTitle>Music for you</SectionTitle>
          <Box
            ref={musicRowScrollRef}
            sx={{
              mx: { xs: -2, sm: 0 },
              px: { xs: 2, sm: 0 },
              display: 'flex',
              gap: { xs: 1.5, md: 2 },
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
      <Box>
        {!loading && contentItems.length > 0 && (
          <SectionTitle>{categories.find((c) => c.id === selectedCategory)?.label || 'For you'}</SectionTitle>
        )}
        {loading ? (
          <MediaGrid aspect="video">
            {Array.from({ length: 12 }).map((_, i) => (
              <TVCardSkeleton key={i} large={i === 0} />
            ))}
          </MediaGrid>
        ) : contentItems.length > 0 ? (
          <MediaGrid aspect="video">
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
          </MediaGrid>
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
        <Typography variant="caption" sx={{ color: '#a1a1aa', display: 'block', mb: 0.5 }}>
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
