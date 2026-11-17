import { useState, useEffect } from 'react'
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  TextField,
  Box,
  Typography,
  CircularProgress,
  Alert,
  Snackbar,
  Divider,
  IconButton,
} from '@mui/material'
import {
  QueueMusic,
  Add as AddIcon,
  Close as CloseIcon,
  Check as CheckIcon,
} from '@mui/icons-material'
import api from '../api/axios'

const AddToPlaylistDialog = ({ open, onClose, trackId, trackTitle }) => {
  const [playlists, setPlaylists] = useState([])
  const [loading, setLoading] = useState(false)
  const [showCreateNew, setShowCreateNew] = useState(false)
  const [newPlaylistName, setNewPlaylistName] = useState('')
  const [creating, setCreating] = useState(false)
  const [adding, setAdding] = useState(false)
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' })

  useEffect(() => {
    if (open) {
      fetchPlaylists()
      setShowCreateNew(false)
      setNewPlaylistName('')
    }
  }, [open])

  const fetchPlaylists = async () => {
    try {
      setLoading(true)
      const response = await api.get('/playlists')
      setPlaylists(response.data)
    } catch (error) {
      console.error('Error fetching playlists:', error)
      showSnackbar('Failed to load playlists', 'error')
    } finally {
      setLoading(false)
    }
  }

  const handleAddToPlaylist = async (playlistId, playlistName) => {
    try {
      setAdding(true)
      await api.post(`/playlists/${playlistId}/tracks`, {
        track_id: trackId
      })
      showSnackbar(`Added to "${playlistName}"`, 'success')
      setTimeout(() => {
        onClose()
      }, 1000)
    } catch (error) {
      console.error('Error adding to playlist:', error)
      if (error.response?.status === 400 && error.response?.data?.detail?.includes('already')) {
        showSnackbar('Track already in this playlist', 'warning')
      } else {
        showSnackbar('Failed to add to playlist', 'error')
      }
    } finally {
      setAdding(false)
    }
  }

  const handleCreatePlaylist = async () => {
    if (!newPlaylistName.trim()) {
      showSnackbar('Please enter a playlist name', 'warning')
      return
    }

    try {
      setCreating(true)
      // Create the playlist
      const createResponse = await api.post('/playlists', {
        name: newPlaylistName.trim(),
        is_personal: true
      })
      
      const newPlaylist = createResponse.data
      
      // Add track to the newly created playlist
      await api.post(`/playlists/${newPlaylist.id}/tracks`, {
        track_id: trackId
      })
      
      showSnackbar(`Created "${newPlaylist.name}" and added track`, 'success')
      setTimeout(() => {
        onClose()
      }, 1000)
    } catch (error) {
      console.error('Error creating playlist:', error)
      showSnackbar('Failed to create playlist', 'error')
    } finally {
      setCreating(false)
    }
  }

  const showSnackbar = (message, severity = 'success') => {
    setSnackbar({ open: true, message, severity })
  }

  const handleCloseSnackbar = () => {
    setSnackbar({ ...snackbar, open: false })
  }

  return (
    <>
      <Dialog 
        open={open} 
        onClose={onClose} 
        maxWidth="sm" 
        fullWidth
        PaperProps={{
          sx: {
            backgroundColor: '#181818',
            backgroundImage: 'none',
          }
        }}
      >
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Typography variant="h6" sx={{ fontWeight: 600 }}>
            Save to Playlist
          </Typography>
          <IconButton onClick={onClose} size="small">
            <CloseIcon />
          </IconButton>
        </DialogTitle>

        <DialogContent sx={{ p: 0 }}>
          {loading ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
              <CircularProgress />
            </Box>
          ) : (
            <>
              {/* Playlist List */}
              {playlists.length > 0 && (
                <>
                  <Typography 
                    variant="body2" 
                    color="text.secondary" 
                    sx={{ px: 3, pt: 2, pb: 1 }}
                  >
                    Select a playlist:
                  </Typography>
                  <List sx={{ pt: 0 }}>
                    {playlists.map((playlist) => (
                      <ListItem key={playlist.id} disablePadding>
                        <ListItemButton
                          onClick={() => handleAddToPlaylist(playlist.id, playlist.name)}
                          disabled={adding}
                          sx={{
                            px: 3,
                            '&:hover': {
                              backgroundColor: '#282828',
                            }
                          }}
                        >
                          <ListItemIcon>
                            <QueueMusic sx={{ color: '#FF0000' }} />
                          </ListItemIcon>
                          <ListItemText
                            primary={playlist.name}
                            secondary={`${playlist.tracks?.length || 0} tracks`}
                            primaryTypographyProps={{
                              fontWeight: 500
                            }}
                          />
                        </ListItemButton>
                      </ListItem>
                    ))}
                  </List>
                </>
              )}

              {/* Create New Section */}
              <Box sx={{ px: 3, py: 2 }}>
                {playlists.length > 0 && (
                  <Divider sx={{ mb: 2 }}>
                    <Typography variant="body2" color="text.secondary">
                      OR
                    </Typography>
                  </Divider>
                )}

                {!showCreateNew ? (
                  <Button
                    fullWidth
                    startIcon={<AddIcon />}
                    onClick={() => setShowCreateNew(true)}
                    sx={{
                      justifyContent: 'flex-start',
                      textTransform: 'none',
                      py: 1.5,
                      backgroundColor: '#272727',
                      '&:hover': {
                        backgroundColor: '#3a3a3a'
                      }
                    }}
                  >
                    Create New Playlist
                  </Button>
                ) : (
                  <Box>
                    <TextField
                      fullWidth
                      autoFocus
                      label="Playlist Name"
                      value={newPlaylistName}
                      onChange={(e) => setNewPlaylistName(e.target.value)}
                      onKeyPress={(e) => {
                        if (e.key === 'Enter') {
                          handleCreatePlaylist()
                        }
                      }}
                      disabled={creating}
                      sx={{
                        mb: 2,
                        '& .MuiOutlinedInput-root': {
                          backgroundColor: '#121212',
                        }
                      }}
                    />
                    <Box sx={{ display: 'flex', gap: 1 }}>
                      <Button
                        variant="outlined"
                        onClick={() => {
                          setShowCreateNew(false)
                          setNewPlaylistName('')
                        }}
                        disabled={creating}
                        fullWidth
                      >
                        Cancel
                      </Button>
                      <Button
                        variant="contained"
                        onClick={handleCreatePlaylist}
                        disabled={!newPlaylistName.trim() || creating}
                        startIcon={creating ? <CircularProgress size={16} /> : <CheckIcon />}
                        fullWidth
                      >
                        {creating ? 'Creating...' : 'Create & Add'}
                      </Button>
                    </Box>
                  </Box>
                )}
              </Box>

              {/* Empty State */}
              {playlists.length === 0 && !showCreateNew && (
                <Box sx={{ textAlign: 'center', py: 4, px: 3 }}>
                  <QueueMusic sx={{ fontSize: 60, color: '#666', mb: 2 }} />
                  <Typography variant="body2" color="text.secondary" gutterBottom>
                    You don't have any playlists yet
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    Create your first playlist to get started
                  </Typography>
                </Box>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Snackbar for notifications */}
      <Snackbar
        open={snackbar.open}
        autoHideDuration={3000}
        onClose={handleCloseSnackbar}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert 
          onClose={handleCloseSnackbar} 
          severity={snackbar.severity}
          variant="filled"
          sx={{ width: '100%' }}
        >
          {snackbar.message}
        </Alert>
      </Snackbar>
    </>
  )
}

export default AddToPlaylistDialog
