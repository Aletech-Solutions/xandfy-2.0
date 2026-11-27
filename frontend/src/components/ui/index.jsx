import { useEffect as _useEffect, useState as _useState } from 'react'
import { Box, Typography, Skeleton, IconButton, CircularProgress, Tooltip } from '@mui/material'
import { PlayArrowRounded, MusicNoteRounded, SmartDisplayRounded, DeleteOutlineRounded, DownloadRounded, DownloadDoneRounded, MoreVertRounded, EqualizerRounded } from '@mui/icons-material'
import TrackMenu from '../TrackMenu'
import { usePlayer } from '../../contexts/PlayerContext'
import { useEffect, useState } from 'react'
import { useOffline } from '../../contexts/OfflineContext'
import { c, radius, focusRing, formatDuration, thumbUrl } from './tokens'

export * from './tokens'

const clamp = (lines) => ({
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  display: '-webkit-box',
  WebkitLineClamp: lines,
  WebkitBoxOrient: 'vertical',
})

/**
 * Media tile for a track or video: rounded artwork, title and one line of
 * meta below (no boxed card). Hover/focus lifts the artwork and reveals a
 * play button. Keeps the old TV-card props (focused, cardRef, onClick).
 */
export const MediaCard = ({ item, focused = false, onClick, cardRef, aspect, onDelete, subtitle, width, sx }) => {
  const isVideo = item?.media_type === 'video'
  const ratio = (aspect || (isVideo ? 'video' : 'square')) === 'video' ? '16 / 9' : '1 / 1'
  const meta = subtitle ?? (item?.artist?.name || item?.channel?.name || 'Unknown artist')
  const duration = formatDuration(item?.duration)
  const off = useOffline()
  const saved = !!off?.downloads[item?.id]
  const pct = off?.progress[item?.id]
  // Offline: show the artwork saved on the device
  const [localArt, setLocalArt] = useState(null)
  useEffect(() => {
    let alive = true
    if (saved && off && !off.online) off.thumbUrl(item.id).then((u) => alive && setLocalArt(u))
    return () => {
      alive = false
    }
  }, [saved, off?.online, item?.id])
  // Song actions: the ⋮ button or a right-click open the same menu
  const isTrack = !!item?.media_type && item?.id != null
  const [menuEl, setMenuEl] = useState(null)
  const [menuPos, setMenuPos] = useState(null)
  // Stays mounted after the first open so the playlist dialog and toast outlive the menu
  const [menuUsed, setMenuUsed] = useState(false)
  const player = usePlayer()
  const nowPlaying = isTrack && player.currentTrack?.id === item.id && player.currentTrack?.media_type !== 'video'
  return (
    <Box
      ref={cardRef}
      onClick={onClick}
      onContextMenu={
        isTrack
          ? (e) => {
              e.preventDefault()
              setMenuPos({ top: e.clientY, left: e.clientX })
              setMenuUsed(true)
            }
          : undefined
      }
      tabIndex={0}
      role="button"
      aria-label={item?.title}
      onKeyDown={(e) => e.key === 'Enter' && onClick?.()}
      sx={{
        cursor: 'pointer',
        outline: 'none',
        minWidth: 0,
        width,
        flexShrink: width ? 0 : undefined,
        scrollSnapAlign: 'start',
        '&:hover .mc-art img, &:focus-visible .mc-art img': { transform: 'scale(1.04)' },
        '&:hover .mc-play': { opacity: 1, transform: 'translateY(0)' },
        '&:hover .mc-del, &:hover .mc-dl, &:hover .mc-more, &:focus-within .mc-more': { opacity: 1 },
        '&:hover .mc-title': { color: '#fff' },
        ...sx,
      }}
    >
      <Box
        className="mc-art"
        sx={{
          position: 'relative',
          aspectRatio: ratio,
          borderRadius: `${radius.md}px`,
          overflow: 'hidden',
          backgroundColor: c.surface2,
          transition: 'box-shadow .2s ease, outline-color .2s ease',
          ...focusRing(focused),
        }}
      >
        {item?.thumbnail_path ? (
          <img
            loading="lazy"
            decoding="async"
            alt=""
            src={localArt || thumbUrl(item.id, 480)}
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', transition: 'transform .35s cubic-bezier(.2,.7,.2,1)' }}
          />
        ) : (
          <Box sx={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', background: `linear-gradient(135deg, ${c.surface2}, ${c.surface3})` }}>
            {isVideo ? <SmartDisplayRounded sx={{ fontSize: 40, color: c.text3 }} /> : <MusicNoteRounded sx={{ fontSize: 40, color: c.text3 }} />}
          </Box>
        )}

        {duration && (
          <Box
            sx={{
              position: 'absolute', right: 8, bottom: 8, px: 0.75, py: 0.25, borderRadius: '6px',
              backgroundColor: 'rgba(0,0,0,0.72)', color: '#fff', fontSize: 11.5, fontWeight: 600,
              fontVariantNumeric: 'tabular-nums', lineHeight: 1.5, backdropFilter: 'blur(6px)',
            }}
          >
            {duration}
          </Box>
        )}
        {isVideo && item?.resolution && /^(2160|1440|1080)/.test(item.resolution) && (
          <Box
            sx={{
              position: 'absolute', left: 8, top: 8, px: 0.75, borderRadius: '6px', backgroundColor: 'rgba(0,0,0,0.6)',
              color: '#fff', fontSize: 10.5, fontWeight: 700, letterSpacing: '.04em', lineHeight: '18px', backdropFilter: 'blur(6px)',
            }}
          >
            {item.resolution.startsWith('2160') ? '4K' : 'HD'}
          </Box>
        )}

        {nowPlaying && (
          <Box
            sx={{
              position: 'absolute', left: 8, top: 8, px: 0.75, py: 0.25, borderRadius: '6px', display: 'flex', alignItems: 'center', gap: 0.5,
              backgroundColor: c.accent, color: '#fff', fontSize: 11, fontWeight: 700, lineHeight: 1.5, boxShadow: '0 4px 12px rgba(0,0,0,0.4)',
            }}
          >
            <EqualizerRounded sx={{ fontSize: 14 }} />
            {player.isPlaying ? 'Playing' : 'Paused'}
          </Box>
        )}

        <Box
          className="mc-play"
          sx={{
            position: 'absolute', left: 10, bottom: 10, width: 40, height: 40, borderRadius: '50%',
            display: 'grid', placeItems: 'center', backgroundColor: c.accent, color: '#fff',
            boxShadow: '0 6px 20px rgba(0,0,0,0.45)', transition: 'opacity .2s ease, transform .2s ease',
            opacity: focused ? 1 : 0, transform: focused ? 'translateY(0)' : 'translateY(6px)',
          }}
        >
          <PlayArrowRounded sx={{ fontSize: 26 }} />
        </Box>

        {off && (
          <Tooltip title={saved ? 'On this device' : pct !== undefined ? `Downloading ${pct}%` : 'Download'} placement="top" disableInteractive>
            <Box
              className={saved || pct !== undefined ? undefined : 'mc-dl'}
              role="button"
              aria-label={saved ? 'Downloaded' : 'Download'}
              onClick={(e) => {
                e.stopPropagation()
                if (pct !== undefined) off.cancel(item.id)
                else if (!saved) off.download(item)
              }}
              sx={{
                position: 'absolute', top: 6, right: onDelete ? 44 : 6, width: 32, height: 32, borderRadius: '50%',
                display: 'grid', placeItems: 'center', cursor: saved ? 'default' : 'pointer',
                backgroundColor: saved ? 'rgba(16,185,129,0.92)' : 'rgba(0,0,0,0.6)', color: '#fff',
                backdropFilter: 'blur(6px)', transition: 'opacity .2s ease, background-color .15s ease',
                opacity: saved || pct !== undefined ? 1 : { xs: 1, md: 0 },
                '&:hover': { backgroundColor: saved ? 'rgba(16,185,129,1)' : c.accent },
              }}
            >
              {pct !== undefined ? (
                <CircularProgress variant={pct > 0 ? 'determinate' : 'indeterminate'} value={pct} size={20} thickness={5} sx={{ color: '#fff' }} />
              ) : saved ? (
                <DownloadDoneRounded sx={{ fontSize: 18 }} />
              ) : (
                <DownloadRounded sx={{ fontSize: 18 }} />
              )}
            </Box>
          </Tooltip>
        )}

        {onDelete && (
          <IconButton
            className="mc-del"
            size="small"
            aria-label="Delete"
            onClick={(e) => {
              e.stopPropagation()
              onDelete(item)
            }}
            sx={{
              position: 'absolute', top: 6, right: 6, opacity: 0, transition: 'opacity .2s ease', p: '6px',
              backgroundColor: 'rgba(0,0,0,0.6)', color: '#fff', '&:hover': { backgroundColor: c.accent },
            }}
          >
            <DeleteOutlineRounded sx={{ fontSize: 18 }} />
          </IconButton>
        )}
      </Box>

      <Box sx={{ pt: 1.25, pr: 0.5, display: 'flex', alignItems: 'flex-start', gap: 0.5 }}>
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Typography className="mc-title" sx={{ ...clamp(2), fontSize: { xs: 13.5, md: 14.5 }, fontWeight: 600, lineHeight: 1.35, color: nowPlaying ? c.accent : c.text, letterSpacing: '-0.01em', transition: 'color .15s' }}>
            {item?.title}
          </Typography>
          {meta && (
            <Typography noWrap sx={{ mt: 0.4, fontSize: { xs: 12.5, md: 13 }, color: c.text2 }}>
              {meta}
            </Typography>
          )}
        </Box>
        {isTrack && (
          <IconButton
            className="mc-more"
            size="small"
            aria-label="More actions"
            tabIndex={-1}
            onClick={(e) => {
              e.stopPropagation()
              setMenuEl(e.currentTarget)
              setMenuUsed(true)
            }}
            sx={{ mt: -0.5, mr: -0.75, p: '5px', color: c.text2, opacity: { xs: 1, md: menuEl ? 1 : 0 }, transition: 'opacity .15s', '&:hover': { color: c.text } }}
          >
            <MoreVertRounded sx={{ fontSize: 20 }} />
          </IconButton>
        )}
      </Box>
      {isTrack && menuUsed && (
        // Portals still bubble React events: keep menu/dialog clicks and keys away from the card
        <Box component="span" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()} onContextMenu={(e) => e.stopPropagation()}>
          <TrackMenu
            track={item}
            anchorEl={menuEl}
            anchorPosition={menuPos}
            onClose={() => {
              setMenuEl(null)
              setMenuPos(null)
            }}
          />
        </Box>
      )}
    </Box>
  )
}

export const CardSkeleton = ({ aspect = 'video', width }) => (
  <Box sx={{ width, flexShrink: width ? 0 : undefined }}>
    <Skeleton variant="rectangular" sx={{ aspectRatio: aspect === 'video' ? '16 / 9' : '1 / 1', height: 'auto', borderRadius: `${radius.md}px`, bgcolor: c.surface2 }} />
    <Skeleton variant="text" width="85%" sx={{ mt: 1, bgcolor: c.surface2 }} />
    <Skeleton variant="text" width="50%" sx={{ bgcolor: c.surface2 }} />
  </Box>
)

/** Responsive grid for MediaCards */
export const MediaGrid = ({ children, aspect = 'video', sx }) => (
  <Box
    sx={{
      display: 'grid',
      // Keep in sync with the pages' itemsPerRow (keyboard/TV grid navigation):
      // <600: 2, <900: 3, <1536: 4, else 5
      gridTemplateColumns: { xs: 'repeat(2, minmax(0,1fr))', sm: 'repeat(3, minmax(0,1fr))', md: 'repeat(4, minmax(0,1fr))', xl: 'repeat(5, minmax(0,1fr))' },
      columnGap: { xs: 1.5, sm: 2, md: 2.5 },
      rowGap: { xs: 2.5, md: 3.5 },
      ...sx,
    }}
  >
    {children}
  </Box>
)

/** Pill-shaped tab / filter chip */
export const TabPill = ({ label, icon: Icon, count, focused = false, selected = false, onClick, tabRef }) => (
  <Box
    ref={tabRef}
    onClick={onClick}
    tabIndex={0}
    role="tab"
    aria-selected={selected}
    onKeyDown={(e) => e.key === 'Enter' && onClick?.()}
    sx={{
      display: 'inline-flex', alignItems: 'center', gap: 0.75, flexShrink: 0,
      height: 36, px: 1.75, borderRadius: `${radius.pill}px`, cursor: 'pointer', userSelect: 'none',
      backgroundColor: selected ? c.text : c.surface2,
      color: selected ? '#0a0a0b' : c.text,
      border: `1px solid ${selected ? c.text : c.border}`,
      fontSize: 14, fontWeight: 600, whiteSpace: 'nowrap',
      transition: 'background-color .15s ease, color .15s ease',
      '&:hover': { backgroundColor: selected ? '#fff' : c.surface3 },
      ...focusRing(focused),
    }}
  >
    {Icon && <Icon sx={{ fontSize: 18 }} />}
    {label}
    {count !== undefined && count !== null && (
      <Box component="span" sx={{ fontWeight: 500, opacity: 0.55, fontVariantNumeric: 'tabular-nums' }}>
        {Number(count).toLocaleString()}
      </Box>
    )}
  </Box>
)

/** Compact pill button used for page controls (search, sort, upload...) */
export const ControlButton = ({ label, value, focused = false, onClick, buttonRef, icon: Icon, primary = false }) => (
  <Box
    ref={buttonRef}
    onClick={onClick}
    tabIndex={0}
    role="button"
    onKeyDown={(e) => e.key === 'Enter' && onClick?.()}
    sx={{
      display: 'inline-flex', alignItems: 'center', gap: 1, height: 40, px: 1.75,
      borderRadius: `${radius.pill}px`, cursor: 'pointer', userSelect: 'none', flexShrink: 0,
      backgroundColor: primary ? c.accent : c.surface2,
      border: `1px solid ${primary ? c.accent : c.border}`,
      color: '#fff', fontSize: 14, transition: 'background-color .15s ease',
      '&:hover': { backgroundColor: primary ? c.accentHover : c.surface3 },
      ...focusRing(focused),
    }}
  >
    {Icon && <Icon sx={{ fontSize: 19, color: primary ? '#fff' : c.text2 }} />}
    {label && value ? (
      <>
        <Box component="span" sx={{ color: primary ? 'rgba(255,255,255,0.8)' : c.text2, fontWeight: 500 }}>{label}</Box>
        <Box component="span" sx={{ fontWeight: 600, maxWidth: 220, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{value}</Box>
      </>
    ) : (
      <Box component="span" sx={{ fontWeight: 600 }}>{value || label}</Box>
    )}
  </Box>
)

export const PaginationButton = ({ label, focused = false, onClick, buttonRef, disabled = false, icon: Icon }) => (
  <Box
    ref={buttonRef}
    onClick={disabled ? undefined : onClick}
    tabIndex={disabled ? -1 : 0}
    role="button"
    aria-disabled={disabled}
    onKeyDown={(e) => !disabled && e.key === 'Enter' && onClick?.()}
    sx={{
      display: 'inline-flex', alignItems: 'center', gap: 0.5, height: 40, px: 1.75,
      borderRadius: `${radius.pill}px`, cursor: disabled ? 'default' : 'pointer', userSelect: 'none',
      backgroundColor: c.surface2, border: `1px solid ${c.border}`, color: c.text,
      fontSize: 14, fontWeight: 600, opacity: disabled ? 0.35 : 1, transition: 'background-color .15s ease',
      '&:hover': { backgroundColor: disabled ? c.surface2 : c.surface3 },
      ...focusRing(focused && !disabled),
    }}
  >
    {Icon && <Icon sx={{ fontSize: 20 }} />}
    {label}
  </Box>
)

/** Page title block: title, one line of meta, optional actions on the right */
export const PageHeader = ({ title, meta, icon: Icon, actions, sx }) => (
  <Box
    sx={{
      display: 'flex', alignItems: { xs: 'flex-start', sm: 'flex-end' }, justifyContent: 'space-between',
      flexDirection: { xs: 'column', sm: 'row' }, gap: 2, mb: { xs: 2.5, md: 3.5 }, ...sx,
    }}
  >
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.75, minWidth: 0 }}>
      {Icon && (
        <Box sx={{ width: 44, height: 44, borderRadius: `${radius.md}px`, display: { xs: 'none', sm: 'grid' }, placeItems: 'center', backgroundColor: c.accentSoft, color: c.accent, flexShrink: 0 }}>
          <Icon sx={{ fontSize: 24 }} />
        </Box>
      )}
      <Box sx={{ minWidth: 0 }}>
        <Typography component="h1" sx={{ fontSize: { xs: 26, md: 32 }, fontWeight: 800, letterSpacing: '-0.035em', lineHeight: 1.1, color: c.text }}>
          {title}
        </Typography>
        {meta && (
          <Typography component="div" sx={{ mt: 0.75, fontSize: 14, color: c.text2, display: 'flex', flexWrap: 'wrap', gap: 0.75, alignItems: 'center' }}>
            {meta}
          </Typography>
        )}
      </Box>
    </Box>
    {actions && <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>{actions}</Box>}
  </Box>
)

export const Dot = () => <Box component="span" sx={{ width: 3, height: 3, borderRadius: '50%', backgroundColor: c.text3, display: 'inline-block' }} />

export const SectionTitle = ({ children, action, sx }) => (
  <Box sx={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', mb: 1.75, ...sx }}>
    <Typography component="h2" sx={{ fontSize: { xs: 18, md: 20 }, fontWeight: 700, letterSpacing: '-0.02em', color: c.text }}>
      {children}
    </Typography>
    {action}
  </Box>
)

/** Column count used by MediaGrid at the current width (for TV/keyboard grid navigation) */
const _cols = () => {
  const w = typeof window === 'undefined' ? 1200 : window.innerWidth
  return w < 600 ? 2 : w < 900 ? 3 : w < 1536 ? 4 : 5
}
export const useGridColumns = () => {
  const [n, setN] = _useState(_cols)
  _useEffect(() => {
    const on = () => setN(_cols())
    window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
  }, [])
  return n
}
