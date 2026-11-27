import { useState } from 'react'
import { Menu, MenuItem, ListItemIcon, ListItemText, Snackbar, Alert } from '@mui/material'
import { QueuePlayNextRounded, AddToQueueRounded, PlaylistAddRounded, PersonRounded } from '@mui/icons-material'
import { useNavigate } from 'react-router-dom'
import { usePlayer } from '../contexts/PlayerContext'
import AddToPlaylistDialog from './AddToPlaylistDialog'

/**
 * Song actions menu (Play next / Add to queue / Add to playlist / Go to artist).
 * Controlled: pass anchor (an element) or anchorPosition ({ top, left }) for right-click.
 */
const TrackMenu = ({ track, anchorEl, anchorPosition, onClose }) => {
  const { playNextInQueue, addToQueue } = usePlayer()
  const navigate = useNavigate()
  const [playlistOpen, setPlaylistOpen] = useState(false)
  const [toast, setToast] = useState('')
  const open = Boolean(anchorEl || anchorPosition)
  const isVideo = track?.media_type === 'video'

  const act = (fn) => (e) => {
    e.stopPropagation()
    onClose()
    fn()
  }

  return (
    <>
      <Menu
        open={open}
        onClose={(e) => {
          e?.stopPropagation?.()
          onClose()
        }}
        onClick={(e) => e.stopPropagation()}
        anchorEl={anchorEl}
        anchorReference={anchorPosition ? 'anchorPosition' : 'anchorEl'}
        anchorPosition={anchorPosition}
        slotProps={{ paper: { sx: { minWidth: 210 } } }}
      >
        {!isVideo && (
          <MenuItem
            onClick={act(() => {
              playNextInQueue(track)
              setToast('Plays next')
            })}
          >
            <ListItemIcon><QueuePlayNextRounded fontSize="small" /></ListItemIcon>
            <ListItemText>Play next</ListItemText>
          </MenuItem>
        )}
        {!isVideo && (
          <MenuItem
            onClick={act(() => {
              addToQueue(track)
              setToast('Added to queue')
            })}
          >
            <ListItemIcon><AddToQueueRounded fontSize="small" /></ListItemIcon>
            <ListItemText>Add to queue</ListItemText>
          </MenuItem>
        )}
        <MenuItem onClick={act(() => setPlaylistOpen(true))}>
          <ListItemIcon><PlaylistAddRounded fontSize="small" /></ListItemIcon>
          <ListItemText>Add to playlist…</ListItemText>
        </MenuItem>
        {track?.artist?.id && (
          <MenuItem onClick={act(() => navigate(`/artist/${track.artist.id}`))}>
            <ListItemIcon><PersonRounded fontSize="small" /></ListItemIcon>
            <ListItemText>Go to {track.artist.name || 'artist'}</ListItemText>
          </MenuItem>
        )}
      </Menu>
      {playlistOpen && (
        <AddToPlaylistDialog
          open={playlistOpen}
          onClose={() => setPlaylistOpen(false)}
          trackId={track.id}
          trackTitle={track.title}
        />
      )}
      <Snackbar
        open={!!toast}
        autoHideDuration={1800}
        onClose={() => setToast('')}
        anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
      >
        <Alert severity="success" variant="filled" onClose={() => setToast('')} sx={{ py: 0 }}>
          {toast}
        </Alert>
      </Snackbar>
    </>
  )
}

export default TrackMenu
