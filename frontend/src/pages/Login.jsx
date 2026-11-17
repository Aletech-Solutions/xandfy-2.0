import { useState, useRef, useEffect } from 'react'
import { useNavigate, Link as RouterLink } from 'react-router-dom'
import {
  Container,
  Box,
  TextField,
  Button,
  Typography,
  Link,
  Alert,
} from '@mui/material'
import { useAuth } from '../contexts/AuthContext'
import { useTVNavigation } from '../hooks/useTVNavigation'

const Login = () => {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const { login } = useAuth()
  const navigate = useNavigate()

  // Refs for form fields
  const usernameRef = useRef(null)
  const passwordRef = useRef(null)
  const submitRef = useRef(null)

  // TV Navigation setup - 3 items (username, password, submit button)
  const { focusedIndex, registerItem } = useTVNavigation({
    totalItems: 3,
    itemsPerRow: 1,
    enabled: true,
    initialFocus: 0,
    onSelect: (index) => {
      if (index === 2) {
        // Submit button selected
        handleSubmit()
      }
    },
  })

  const handleSubmit = async (e) => {
    if (e) e.preventDefault()
    setError('')
    setLoading(true)

    const result = await login(username, password)

    if (result.success) {
      navigate('/')
    } else {
      setError(result.error)
    }

    setLoading(false)
  }

  // Register items with TV navigation
  useEffect(() => {
    registerItem(0, usernameRef.current)
    registerItem(1, passwordRef.current)
    registerItem(2, submitRef.current)
  }, [registerItem])

  // Handle Enter key on last input field
  const handlePasswordKeyDown = (e) => {
    if (e.key === 'Enter' && focusedIndex === 1) {
      handleSubmit()
    }
  }

  return (
    <Box
      sx={{
        minHeight: '100vh',
        backgroundColor: '#0f0f0f',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 4,
      }}
    >
      <Container maxWidth="md">
        <Box
          sx={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
          }}
        >
          <Typography
            component="h1"
            variant="h2"
            sx={{
              mb: 2,
              color: '#FF0000',
              fontWeight: 'bold',
              fontSize: '4rem',
            }}
          >
            Xandfy
          </Typography>
          <Typography
            component="h2"
            variant="h4"
            sx={{
              mb: 5,
              fontSize: '2.5rem',
              color: '#ffffff',
            }}
          >
            Sign in
          </Typography>
          {error && (
            <Alert
              severity="error"
              sx={{
                width: '100%',
                mb: 3,
                fontSize: '1.2rem',
                '& .MuiAlert-message': {
                  fontSize: '1.2rem',
                },
              }}
            >
              {error}
            </Alert>
          )}
          <Box component="form" onSubmit={handleSubmit} sx={{ width: '100%', maxWidth: '600px' }}>
            <TextField
              inputRef={usernameRef}
              margin="normal"
              required
              fullWidth
              label="Username"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              sx={{
                mb: 3,
                '& .MuiInputBase-root': {
                  height: '72px',
                  fontSize: '1.3rem',
                  backgroundColor: '#1a1a1a',
                },
                '& .MuiInputLabel-root': {
                  fontSize: '1.3rem',
                },
                '& .MuiInputBase-input': {
                  fontSize: '1.3rem',
                  color: '#ffffff',
                },
                '& .MuiOutlinedInput-root': {
                  '&:hover fieldset': {
                    borderColor: '#666',
                  },
                  '&.Mui-focused fieldset': {
                    borderColor: '#FF0000',
                    borderWidth: '3px',
                  },
                },
                '& .MuiInputLabel-root.Mui-focused': {
                  color: '#FF0000',
                },
              }}
              InputProps={{
                sx: {
                  '&:focus-within': {
                    boxShadow: '0 0 0 4px rgba(255, 0, 0, 0.3)',
                  },
                },
              }}
            />
            <TextField
              inputRef={passwordRef}
              margin="normal"
              required
              fullWidth
              label="Password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={handlePasswordKeyDown}
              sx={{
                mb: 4,
                '& .MuiInputBase-root': {
                  height: '72px',
                  fontSize: '1.3rem',
                  backgroundColor: '#1a1a1a',
                },
                '& .MuiInputLabel-root': {
                  fontSize: '1.3rem',
                },
                '& .MuiInputBase-input': {
                  fontSize: '1.3rem',
                  color: '#ffffff',
                },
                '& .MuiOutlinedInput-root': {
                  '&:hover fieldset': {
                    borderColor: '#666',
                  },
                  '&.Mui-focused fieldset': {
                    borderColor: '#FF0000',
                    borderWidth: '3px',
                  },
                },
                '& .MuiInputLabel-root.Mui-focused': {
                  color: '#FF0000',
                },
              }}
              InputProps={{
                sx: {
                  '&:focus-within': {
                    boxShadow: '0 0 0 4px rgba(255, 0, 0, 0.3)',
                  },
                },
              }}
            />
            <Button
              ref={submitRef}
              type="submit"
              fullWidth
              variant="contained"
              disabled={loading}
              sx={{
                mt: 2,
                mb: 3,
                minHeight: '72px',
                fontSize: '1.5rem',
                fontWeight: 'bold',
                backgroundColor: '#FF0000',
                '&:hover': {
                  backgroundColor: '#cc0000',
                },
                '&:focus': {
                  outline: '3px solid #ffffff',
                  outlineOffset: '4px',
                  boxShadow: '0 0 0 6px rgba(255, 0, 0, 0.4)',
                },
                '&.Mui-disabled': {
                  backgroundColor: '#666',
                  color: '#999',
                },
              }}
            >
              {loading ? 'Signing in...' : 'Sign In'}
            </Button>
            <Box sx={{ textAlign: 'center' }}>
              <Link
                component={RouterLink}
                to="/register"
                sx={{
                  fontSize: '1.2rem',
                  color: '#ffffff',
                  textDecoration: 'none',
                  '&:hover': {
                    color: '#FF0000',
                  },
                }}
              >
                Don't have an account? Sign Up
              </Link>
            </Box>
          </Box>
        </Box>
      </Container>
    </Box>
  )
}

export default Login
