import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Box,
  Typography,
  TextField,
  CircularProgress,
  Collapse,
  Alert,
} from '@mui/material'
import {
  CloudDownload,
  MusicNote,
  VideoLibrary,
  Link as LinkIcon,
  PlaylistAdd,
  CheckCircle,
  HighQuality,
  SmartDisplay,
  GraphicEq,
  InfoOutlined,
} from '@mui/icons-material'
import api from '../api/axios'
import { PageHeader } from '../components/ui'
import RecentImports from '../components/RecentImports'
import { useTVNavigation } from '../hooks/useTVNavigation'

const QUALITY_OPTIONS = ['1080p', '720p', '480p', '360p']

// Generic focusable selector pill
const SPOTIFY_RE = /(open\.spotify\.com\/|^spotify:)/i
const YOUTUBE_RE = /(youtube\.com\/|youtu\.be\/)/i
const SPOTIFY_GREEN = '#1DB954'

const Pill = ({ label, selected, focused, onClick, pillRef, icon: Icon, color }) => (
  <Box
    ref={pillRef}
    onClick={onClick}
    tabIndex={0}
    sx={{
      display: 'flex',
      alignItems: 'center',
      gap: 1,
      px: 2.5,
      py: 1.25,
      borderRadius: '8px',
      cursor: 'pointer',
      border: focused
        ? `2px solid ${color || '#fff'}`
        : selected
          ? `2px solid ${color || 'rgba(255,255,255,0.35)'}`
          : '2px solid rgba(255,255,255,0.1)',
      backgroundColor: selected
        ? `${color ? color + '22' : 'rgba(255,255,255,0.08)'}`
        : 'rgba(255,255,255,0.03)',
      transform: focused ? 'scale(1.04)' : 'scale(1)',
      transition: 'all 0.15s ease',
      outline: 'none',
      '&:hover': { backgroundColor: 'rgba(255,255,255,0.07)' },
    }}
  >
    {Icon && <Icon sx={{ fontSize: 18, color: selected ? (color || '#fff') : 'rgba(255,255,255,0.4)' }} />}
    <Typography
      sx={{
        fontSize: '0.9rem',
        fontWeight: selected ? 700 : 500,
        color: selected ? (color || '#fff') : 'rgba(255,255,255,0.45)',
        lineHeight: 1,
      }}
    >
      {label}
    </Typography>
    {selected && (
      <CheckCircle sx={{ fontSize: 14, color: color || '#fff', ml: 0.25 }} />
    )}
  </Box>
)

// Large media type card
const MediaCard = ({ type, label, description, icon: Icon, selected, focused, onClick, cardRef }) => (
  <Box
    ref={cardRef}
    onClick={onClick}
    tabIndex={0}
    sx={{
      flex: 1,
      p: 3,
      borderRadius: '12px',
      cursor: 'pointer',
      border: focused
        ? '2px solid #fff'
        : selected
          ? '2px solid #ef4444'
          : '2px solid rgba(255,255,255,0.1)',
      backgroundColor: selected
        ? 'rgba(239,68,68,0.1)'
        : focused
          ? 'rgba(255,255,255,0.05)'
          : 'rgba(255,255,255,0.02)',
      transform: focused ? 'scale(1.03)' : 'scale(1)',
      transition: 'all 0.15s ease',
      outline: 'none',
      display: 'flex',
      flexDirection: 'column',
      gap: 1,
      '&:hover': { backgroundColor: selected ? 'rgba(239,68,68,0.12)' : 'rgba(255,255,255,0.05)' },
    }}
  >
    <Icon
      sx={{
        fontSize: 32,
        color: selected ? '#ef4444' : 'rgba(255,255,255,0.35)',
        transition: 'color 0.15s',
      }}
    />
    <Typography sx={{ fontWeight: 700, fontSize: '1rem', color: selected ? '#fff' : 'rgba(255,255,255,0.6)' }}>
      {label}
    </Typography>
    <Typography sx={{ fontSize: '0.78rem', color: 'rgba(255,255,255,0.3)', lineHeight: 1.5 }}>
      {description}
    </Typography>
  </Box>
)

// Submit button
const SubmitBtn = ({ loading, focused, onClick, btnRef, disabled }) => (
  <Box
    ref={btnRef}
    onClick={disabled || loading ? undefined : onClick}
    tabIndex={0}
    sx={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 1.5,
      px: 4,
      py: 1.75,
      borderRadius: '10px',
      cursor: disabled || loading ? 'not-allowed' : 'pointer',
      backgroundColor: disabled ? 'rgba(239,68,68,0.25)' : loading ? '#dc2626' : '#ef4444',
      border: focused && !disabled ? '2px solid #fff' : '2px solid transparent',
      transform: focused && !disabled ? 'scale(1.04)' : 'scale(1)',
      transition: 'all 0.15s ease',
      outline: 'none',
      opacity: disabled ? 0.5 : 1,
      '&:hover': { backgroundColor: disabled ? undefined : '#dc2626' },
    }}
  >
    {loading ? (
      <CircularProgress size={20} sx={{ color: '#fff' }} />
    ) : (
      <CloudDownload sx={{ fontSize: 22, color: '#fff' }} />
    )}
    <Typography sx={{ fontWeight: 700, fontSize: '1rem', color: '#fff', letterSpacing: '-0.01em' }}>
      {loading ? 'Starting…' : 'Start Import'}
    </Typography>
  </Box>
)

// Toggle switch row
const ToggleRow = ({ label, description, checked, focused, onChange, rowRef }) => (
  <Box
    ref={rowRef}
    onClick={onChange}
    tabIndex={0}
    sx={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 2,
      px: 2.5,
      py: 1.75,
      borderRadius: '10px',
      cursor: 'pointer',
      border: focused ? '2px solid rgba(255,255,255,0.6)' : '2px solid rgba(255,255,255,0.07)',
      backgroundColor: focused ? 'rgba(255,255,255,0.05)' : 'transparent',
      transition: 'all 0.15s',
      outline: 'none',
    }}
  >
    <Box>
      <Typography sx={{ fontWeight: 600, color: '#d0d0d0', fontSize: '0.9rem' }}>{label}</Typography>
      {description && (
        <Typography sx={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.3)', mt: 0.25 }}>{description}</Typography>
      )}
    </Box>
    {/* Custom toggle */}
    <Box
      sx={{
        width: 44,
        height: 24,
        borderRadius: 12,
        backgroundColor: checked ? '#ef4444' : 'rgba(255,255,255,0.12)',
        position: 'relative',
        flexShrink: 0,
        transition: 'background-color 0.2s',
      }}
    >
      <Box
        sx={{
          position: 'absolute',
          top: 3,
          left: checked ? 23 : 3,
          width: 18,
          height: 18,
          borderRadius: '50%',
          backgroundColor: '#fff',
          transition: 'left 0.2s',
          boxShadow: '0 1px 4px rgba(0,0,0,0.4)',
        }}
      />
    </Box>
  </Box>
)

const Import = () => {
  const navigate = useNavigate()
  const urlInputRef = useRef(null)
  const nameInputRef = useRef(null)

  const [url, setUrl] = useState('')
  const [mediaType, setMediaType] = useState('video') // 'audio' | 'video'
  const [quality, setQuality] = useState('1080p')
  const [createPlaylist, setCreatePlaylist] = useState(true)
  const [playlistName, setPlaylistName] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [urlFocused, setUrlFocused] = useState(false)
  const [nameFocused, setNameFocused] = useState(false)
  // 'youtube' | 'spotify': follows the pasted link, can also be picked by hand
  const [source, setSource] = useState('youtube')
  const isSpotify = source === 'spotify'
  const spotifyEditorial = isSpotify && /playlist[/:]37i9/i.test(url)

  const onUrlChange = (v) => {
    setUrl(v)
    if (SPOTIFY_RE.test(v.trim())) setSource('spotify')
    else if (YOUTUBE_RE.test(v.trim())) setSource('youtube')
  }

  // Navigation sections:
  // 0 = url input, 1-2 = media type cards, 3-6 = quality pills (video only),
  // 7 = playlist toggle, 8 = playlist name input, 9 = submit
  // We use a flat focusable list approach — just register key interactive elements

  const mediaNav = useTVNavigation({
    totalItems: 2,
    onSelect: (i) => setMediaType(i === 0 ? 'audio' : 'video'),
    enabled: true,
    categoryMode: true,
    initialFocus: 1,
  })

  const qualityNav = useTVNavigation({
    totalItems: QUALITY_OPTIONS.length,
    onSelect: (i) => setQuality(QUALITY_OPTIONS[i]),
    enabled: mediaType === 'video',
    categoryMode: true,
    initialFocus: 0,
  })

  // Submit handler
  const handleSubmit = async () => {
    const trimmedUrl = url.trim()
    if (!trimmedUrl) {
      setError(isSpotify ? 'Please paste a Spotify link.' : 'Please enter a YouTube URL.')
      urlInputRef.current?.focus()
      return
    }
    if (isSpotify && !SPOTIFY_RE.test(trimmedUrl)) {
      setError('That is not a Spotify link. Paste an open.spotify.com link, or switch the source to YouTube.')
      return
    }
    if (!isSpotify && SPOTIFY_RE.test(trimmedUrl)) {
      setSource('spotify')
    }
    setError('')
    setLoading(true)
    const spotify = SPOTIFY_RE.test(trimmedUrl)
    try {
      const payload = {
        playlist_url: trimmedUrl,
        media_type: spotify ? 'audio' : mediaType,
        create_playlist: createPlaylist,
        playlist_name: createPlaylist && playlistName.trim() ? playlistName.trim() : null,
        video_quality: !spotify && mediaType === 'video' ? quality : undefined,
      }
      const res = await api.post('/youtube/import', payload)

      // Navigate immediately to progress page
      // Note: We don't setLoading(false) here because the component will unmount
      navigate(`/import/${res.data.job_id}`, { replace: true })
    } catch (err) {
      const msg = err.response?.data?.detail || 'Failed to start import. Check the URL and try again.'
      setError(msg)
      setLoading(false)
    }
  }

  // Allow pressing Enter in URL/name input to submit
  const handleUrlKeyDown = (e) => {
    if (e.key === 'Enter') handleSubmit()
  }
  const handleNameKeyDown = (e) => {
    if (e.key === 'Enter') handleSubmit()
  }

  return (
    <Box sx={{ pb: 6 }}>

      <PageHeader title="Import" meta="Paste a YouTube / YouTube Music link (video, playlist, channel) or a public Spotify link (song, album, playlist, artist)." />

      {/* Form */}
      <Box sx={{ maxWidth: 720, display: 'flex', flexDirection: 'column', gap: 3.5 }}>

        {/* Error */}
        {error && (
          <Alert
            severity="error"
            onClose={() => setError('')}
            sx={{
              backgroundColor: 'rgba(239,68,68,0.12)',
              color: '#f0a0a0',
              border: '1px solid rgba(239,68,68,0.3)',
              '& .MuiAlert-icon': { color: '#ef4444' },
              borderRadius: '10px',
            }}
          >
            {error}
          </Alert>
        )}

        {/* Source */}
        <Box>
          <Typography sx={{ fontSize: '0.82rem', fontWeight: 600, color: 'rgba(255,255,255,0.5)', letterSpacing: '0.04em', textTransform: 'uppercase', mb: 1.5 }}>
            Source
          </Typography>
          <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
            <Pill label="YouTube" icon={SmartDisplay} selected={!isSpotify} onClick={() => setSource('youtube')} color="#ef4444" />
            <Pill label="Spotify (spotDL)" icon={GraphicEq} selected={isSpotify} onClick={() => setSource('spotify')} color={SPOTIFY_GREEN} />
          </Box>
        </Box>

        {/* URL input */}
        <Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
            <LinkIcon sx={{ fontSize: 16, color: 'rgba(255,255,255,0.35)' }} />
            <Typography sx={{ fontSize: '0.82rem', fontWeight: 600, color: 'rgba(255,255,255,0.5)', letterSpacing: '0.04em', textTransform: 'uppercase' }}>
              {isSpotify ? 'Spotify link' : 'YouTube URL'}
            </Typography>
          </Box>
          <TextField
            inputRef={urlInputRef}
            fullWidth
            placeholder={isSpotify ? 'https://open.spotify.com/playlist/... (or album, track, artist)' : 'https://www.youtube.com/watch?v=... or playlist URL'}
            value={url}
            onChange={(e) => onUrlChange(e.target.value)}
            onKeyDown={handleUrlKeyDown}
            onFocus={() => setUrlFocused(true)}
            onBlur={() => setUrlFocused(false)}
            autoComplete="off"
            sx={{
              '& .MuiOutlinedInput-root': {
                backgroundColor: 'rgba(255,255,255,0.04)',
                borderRadius: '10px',
                fontSize: '0.95rem',
                color: '#f4f4f5',
                '& fieldset': { borderColor: urlFocused ? 'rgba(255,255,255,0.4)' : 'rgba(255,255,255,0.1)', transition: 'border-color 0.15s' },
                '&:hover fieldset': { borderColor: 'rgba(255,255,255,0.2)' },
                '&.Mui-focused fieldset': { borderColor: 'rgba(255,255,255,0.5)', borderWidth: 1 },
              },
              '& input::placeholder': { color: 'rgba(255,255,255,0.2)', fontSize: '0.88rem' },
            }}
          />
        </Box>

        {/* Spotify: audio only, explain how it works */}
        <Collapse in={isSpotify} unmountOnExit>
          <Alert
            icon={<InfoOutlined fontSize="small" />}
            severity={spotifyEditorial ? 'warning' : 'info'}
            sx={{
              backgroundColor: spotifyEditorial ? 'rgba(245,158,11,0.10)' : 'rgba(29,185,84,0.08)',
              color: '#d4d4d8',
              border: `1px solid ${spotifyEditorial ? 'rgba(245,158,11,0.35)' : 'rgba(29,185,84,0.3)'}`,
              '& .MuiAlert-icon': { color: spotifyEditorial ? '#f59e0b' : SPOTIFY_GREEN },
              borderRadius: '10px',
              fontSize: '0.86rem',
            }}
          >
            {spotifyEditorial ? (
              <>This looks like a playlist made by Spotify itself (Top Hits, Daily Mix, Discover Weekly…). Spotify blocks other apps from reading those. Copy the songs into a public playlist of your own and import that one instead.</>
            ) : (
              <>Spotify imports are <b>audio only (MP3)</b>. spotDL reads the songs from Spotify, finds each one on YouTube Music and tags it with Spotify&apos;s title, artist, album and cover. Works with public songs, albums, playlists and artists. Songs already in your library are skipped.</>
            )}
          </Alert>
        </Collapse>

        {/* Media type */}
        {!isSpotify && <Box>
          <Typography sx={{ fontSize: '0.82rem', fontWeight: 600, color: 'rgba(255,255,255,0.5)', letterSpacing: '0.04em', textTransform: 'uppercase', mb: 1.5 }}>
            Media Type
          </Typography>
          <Box sx={{ display: 'flex', gap: 2 }}>
            <MediaCard
              type="audio"
              label="Audio"
              description="Download as MP3. Best for music and podcasts."
              icon={MusicNote}
              selected={mediaType === 'audio'}
              focused={mediaNav.focusedIndex === 0}
              onClick={() => setMediaType('audio')}
              cardRef={(el) => mediaNav.registerItem(0, el)}
            />
            <MediaCard
              type="video"
              label="Video"
              description="Download as MP4. Best for music videos and AMVs."
              icon={VideoLibrary}
              selected={mediaType === 'video'}
              focused={mediaNav.focusedIndex === 1}
              onClick={() => setMediaType('video')}
              cardRef={(el) => mediaNav.registerItem(1, el)}
            />
          </Box>
        </Box>}

        {/* Video quality (only for video) */}
        <Collapse in={!isSpotify && mediaType === 'video'} unmountOnExit>
          <Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.5 }}>
              <HighQuality sx={{ fontSize: 16, color: 'rgba(255,255,255,0.35)' }} />
              <Typography sx={{ fontSize: '0.82rem', fontWeight: 600, color: 'rgba(255,255,255,0.5)', letterSpacing: '0.04em', textTransform: 'uppercase' }}>
                Video Quality
              </Typography>
            </Box>
            <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
              {QUALITY_OPTIONS.map((q, i) => (
                <Pill
                  key={q}
                  label={q}
                  selected={quality === q}
                  focused={qualityNav.focusedIndex === i}
                  onClick={() => setQuality(q)}
                  pillRef={(el) => qualityNav.registerItem(i, el)}
                  color="#ef4444"
                />
              ))}
            </Box>
          </Box>
        </Collapse>

        {/* Playlist settings */}
        <Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.5 }}>
            <PlaylistAdd sx={{ fontSize: 16, color: 'rgba(255,255,255,0.35)' }} />
            <Typography sx={{ fontSize: '0.82rem', fontWeight: 600, color: 'rgba(255,255,255,0.5)', letterSpacing: '0.04em', textTransform: 'uppercase' }}>
              Playlist
            </Typography>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            <ToggleRow
              label="Create a playlist"
              description="Group imported tracks into a playlist in your library"
              checked={createPlaylist}
              onChange={() => setCreatePlaylist((v) => !v)}
            />

            <Collapse in={createPlaylist} unmountOnExit>
              <Box sx={{ pt: 0.5 }}>
                <TextField
                  inputRef={nameInputRef}
                  fullWidth
                  placeholder={`Playlist name (optional — uses the ${isSpotify ? 'Spotify' : 'YouTube'} title if empty)`}
                  value={playlistName}
                  onChange={(e) => setPlaylistName(e.target.value)}
                  onKeyDown={handleNameKeyDown}
                  onFocus={() => setNameFocused(true)}
                  onBlur={() => setNameFocused(false)}
                  autoComplete="off"
                  sx={{
                    '& .MuiOutlinedInput-root': {
                      backgroundColor: 'rgba(255,255,255,0.04)',
                      borderRadius: '10px',
                      fontSize: '0.92rem',
                      color: '#f4f4f5',
                      '& fieldset': { borderColor: nameFocused ? 'rgba(255,255,255,0.4)' : 'rgba(255,255,255,0.1)', transition: 'border-color 0.15s' },
                      '&:hover fieldset': { borderColor: 'rgba(255,255,255,0.2)' },
                      '&.Mui-focused fieldset': { borderColor: 'rgba(255,255,255,0.5)', borderWidth: 1 },
                    },
                    '& input::placeholder': { color: 'rgba(255,255,255,0.2)', fontSize: '0.85rem' },
                  }}
                />
              </Box>
            </Collapse>
          </Box>
        </Box>

        {/* Divider */}
        <Box sx={{ height: '1px', backgroundColor: 'rgba(255,255,255,0.07)' }} />

        {/* Submit */}
        <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
          <SubmitBtn
            loading={loading}
            disabled={!url.trim()}
            onClick={handleSubmit}
          />
        </Box>
      </Box>

      <RecentImports />
    </Box>
  )
}

export default Import
