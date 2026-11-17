import React, { useState, useRef } from 'react'
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
  Box,
  Typography,
  LinearProgress,
  IconButton,
  Alert,
} from '@mui/material'
import {
  CloudUpload as UploadIcon,
  Close as CloseIcon,
  VideoLibrary as VideoIcon,
  MusicNote as MusicIcon,
  CheckCircle as SuccessIcon,
} from '@mui/icons-material'
import api from '../api/axios'

const UploadModal = ({ open, onClose, onUploadSuccess }) => {
  const [file, setFile] = useState(null)
  const [title, setTitle] = useState('')
  const [artistName, setArtistName] = useState('')
  const [albumName, setAlbumName] = useState('')
  const [uploading, setUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [error, setError] = useState(null)
  const [success, setSuccess] = useState(false)
  const fileInputRef = useRef(null)

  const handleFileSelect = (event) => {
    const selectedFile = event.target.files[0]
    if (selectedFile) {
      setFile(selectedFile)
      setError(null)
      // Auto-fill title from filename if empty
      if (!title) {
        const nameWithoutExt = selectedFile.name.replace(/\.[^/.]+$/, '')
        setTitle(nameWithoutExt)
      }
    }
  }

  const handleDrop = (event) => {
    event.preventDefault()
    const droppedFile = event.dataTransfer.files[0]
    if (droppedFile) {
      setFile(droppedFile)
      setError(null)
      if (!title) {
        const nameWithoutExt = droppedFile.name.replace(/\.[^/.]+$/, '')
        setTitle(nameWithoutExt)
      }
    }
  }

  const handleDragOver = (event) => {
    event.preventDefault()
  }

  const handleUpload = async () => {
    if (!file) {
      setError('Please select a file to upload')
      return
    }

    // Check file size (limit to 2GB)
    const maxSize = 2 * 1024 * 1024 * 1024 // 2GB in bytes
    if (file.size > maxSize) {
      setError('File size exceeds 2GB limit')
      return
    }

    setUploading(true)
    setError(null)
    setSuccess(false)
    setUploadProgress(0)

    const formData = new FormData()
    formData.append('file', file)
    if (title) formData.append('title', title)
    if (artistName) formData.append('artist_name', artistName)
    if (albumName) formData.append('album_name', albumName)

    try {
      const response = await api.post('/tracks/upload', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
        onUploadProgress: (progressEvent) => {
          const percentCompleted = Math.round(
            (progressEvent.loaded * 100) / progressEvent.total
          )
          setUploadProgress(percentCompleted)
        },
      })

      setSuccess(true)
      setUploadProgress(100)

      // Wait a bit to show success message
      setTimeout(() => {
        if (onUploadSuccess) {
          onUploadSuccess(response.data)
        }
        handleClose()
      }, 1500)
    } catch (err) {
      console.error('Upload error:', err)
      setError(err.response?.data?.detail || 'Failed to upload file')
      setUploading(false)
      setSuccess(false)
      setUploadProgress(0)
    }
  }

  const handleClose = () => {
    if (!uploading) {
      setFile(null)
      setTitle('')
      setArtistName('')
      setAlbumName('')
      setUploadProgress(0)
      setError(null)
      setSuccess(false)
      onClose()
    }
  }

  const isVideo = file?.type.startsWith('video/')
  const isAudio = file?.type.startsWith('audio/')

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      maxWidth="sm"
      fullWidth
      PaperProps={{
        sx: {
          backgroundColor: '#1c1c21',
          borderRadius: '16px',
          border: '1px solid rgba(255,255,255,0.1)',
        },
      }}
    >
      <DialogTitle
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          pb: 2,
          borderBottom: '1px solid rgba(255,255,255,0.1)',
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <UploadIcon sx={{ fontSize: 32, color: '#ef4444' }} />
          <Typography
            variant="h5"
            sx={{
              fontWeight: 700,
              color: '#f4f4f5',
              letterSpacing: '-0.02em',
            }}
          >
            Upload Media
          </Typography>
        </Box>
        <IconButton
          onClick={handleClose}
          disabled={uploading}
          sx={{
            color: '#a1a1aa',
            '&:hover': { color: '#f4f4f5' },
          }}
        >
          <CloseIcon />
        </IconButton>
      </DialogTitle>

      <DialogContent sx={{ pt: 3, pb: 2 }}>
        {error && (
          <Alert
            severity="error"
            sx={{
              mb: 3,
              backgroundColor: 'rgba(239,68,68,0.15)',
              border: '1px solid #ef4444',
            }}
          >
            {error}
          </Alert>
        )}

        {success && (
          <Alert
            severity="success"
            icon={<SuccessIcon />}
            sx={{
              mb: 3,
              backgroundColor: 'rgba(76,175,80,0.15)',
              border: '1px solid #4CAF50',
            }}
          >
            Upload successful!
          </Alert>
        )}

        {/* File Drop Zone */}
        {!file && !uploading && (
          <Box
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onClick={() => fileInputRef.current?.click()}
            sx={{
              border: '3px dashed rgba(239,68,68,0.5)',
              borderRadius: '12px',
              p: 6,
              textAlign: 'center',
              cursor: 'pointer',
              backgroundColor: 'rgba(239,68,68,0.05)',
              transition: 'all 0.3s ease',
              '&:hover': {
                borderColor: '#ef4444',
                backgroundColor: 'rgba(239,68,68,0.1)',
              },
            }}
          >
            <UploadIcon sx={{ fontSize: 80, color: '#ef4444', mb: 2 }} />
            <Typography
              variant="h6"
              sx={{ color: '#f4f4f5', fontWeight: 600, mb: 1 }}
            >
              Drop your file here
            </Typography>
            <Typography variant="body2" sx={{ color: '#a1a1aa', mb: 2 }}>
              or click to browse
            </Typography>
            <Typography variant="caption" sx={{ color: '#606060' }}>
              Supported formats: MP4, MKV, WebM, AVI, MOV, MP3, OPUS, M4A, FLAC, WAV, OGG
            </Typography>
          </Box>
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept="video/*,audio/*"
          onChange={handleFileSelect}
          style={{ display: 'none' }}
        />

        {/* File Info */}
        {file && (
          <Box
            sx={{
              p: 3,
              backgroundColor: 'transparent',
              borderRadius: '12px',
              border: '1px solid rgba(255,255,255,0.1)',
              mb: 3,
            }}
          >
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 2 }}>
              {isVideo ? (
                <VideoIcon sx={{ fontSize: 40, color: '#ef4444' }} />
              ) : isAudio ? (
                <MusicIcon sx={{ fontSize: 40, color: '#ef4444' }} />
              ) : (
                <UploadIcon sx={{ fontSize: 40, color: '#ef4444' }} />
              )}
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography
                  variant="body1"
                  sx={{
                    fontWeight: 600,
                    color: '#f4f4f5',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {file.name}
                </Typography>
                <Typography variant="body2" sx={{ color: '#a1a1aa' }}>
                  {(file.size / (1024 * 1024)).toFixed(2)} MB
                </Typography>
              </Box>
              {!uploading && (
                <IconButton
                  onClick={() => setFile(null)}
                  size="small"
                  sx={{ color: '#a1a1aa' }}
                >
                  <CloseIcon />
                </IconButton>
              )}
            </Box>

            {uploading && (
              <Box sx={{ mt: 2 }}>
                <Box
                  sx={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    mb: 1,
                  }}
                >
                  <Typography variant="body2" sx={{ color: '#a1a1aa' }}>
                    {success ? 'Upload complete' : 'Uploading...'}
                  </Typography>
                  <Typography
                    variant="body2"
                    sx={{ color: '#ef4444', fontWeight: 600 }}
                  >
                    {uploadProgress}%
                  </Typography>
                </Box>
                <LinearProgress
                  variant="determinate"
                  value={uploadProgress}
                  sx={{
                    height: 8,
                    borderRadius: 4,
                    backgroundColor: '#26262c',
                    '& .MuiLinearProgress-bar': {
                      backgroundColor: success ? '#4CAF50' : '#ef4444',
                      borderRadius: 4,
                    },
                  }}
                />
              </Box>
            )}
          </Box>
        )}

        {/* Metadata Fields */}
        {file && !uploading && !success && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
            <TextField
              label="Title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              fullWidth
              sx={{
                '& .MuiOutlinedInput-root': {
                  backgroundColor: 'transparent',
                },
              }}
            />
            <TextField
              label="Artist"
              value={artistName}
              onChange={(e) => setArtistName(e.target.value)}
              fullWidth
              sx={{
                '& .MuiOutlinedInput-root': {
                  backgroundColor: 'transparent',
                },
              }}
            />
            <TextField
              label="Album (optional)"
              value={albumName}
              onChange={(e) => setAlbumName(e.target.value)}
              fullWidth
              sx={{
                '& .MuiOutlinedInput-root': {
                  backgroundColor: 'transparent',
                },
              }}
            />
          </Box>
        )}
      </DialogContent>

      <DialogActions
        sx={{
          px: 3,
          py: 2.5,
          borderTop: '1px solid rgba(255,255,255,0.1)',
          gap: 2,
        }}
      >
        <Button
          onClick={handleClose}
          disabled={uploading}
          sx={{
            color: '#a1a1aa',
            fontSize: '1rem',
            fontWeight: 600,
            px: 3,
            py: 1.5,
            '&:hover': {
              backgroundColor: 'rgba(255,255,255,0.08)',
            },
          }}
        >
          {success ? 'Close' : 'Cancel'}
        </Button>
        {!success && (
          <Button
            onClick={handleUpload}
            disabled={!file || uploading}
            variant="contained"
            sx={{
              backgroundColor: '#ef4444',
              color: 'white',
              fontSize: '1rem',
              fontWeight: 700,
              px: 4,
              py: 1.5,
              '&:hover': {
                backgroundColor: '#C62828',
              },
              '&:disabled': {
                backgroundColor: 'rgba(239,68,68,0.3)',
                color: 'rgba(255,255,255,0.3)',
              },
            }}
          >
            {uploading ? 'Uploading...' : 'Upload'}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  )
}

export default UploadModal
