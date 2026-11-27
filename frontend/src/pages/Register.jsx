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
import { GraphicEqRounded } from '@mui/icons-material'

const Register = () => {
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const { register } = useAuth()
  const navigate = useNavigate()

  // Refs for form fields
  const usernameRef = useRef(null)
  const emailRef = useRef(null)
  const passwordRef = useRef(null)
  const confirmPasswordRef = useRef(null)
  const submitRef = useRef(null)

  // TV Navigation setup - 5 items (username, email, password, confirm password, submit button)
  const { focusedIndex, registerItem } = useTVNavigation({
    totalItems: 5,
    itemsPerRow: 1,
    enabled: true,
    initialFocus: 0,
    onSelect: (index) => {
      if (index === 4) {
        // Submit button selected
        handleSubmit()
      }
    },
  })

  const handleSubmit = async (e) => {
    if (e) e.preventDefault()
    setError('')

    if (password !== confirmPassword) {
      setError('Passwords do not match')
      return
    }

    setLoading(true)
    const result = await register(username, email, password)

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
    registerItem(1, emailRef.current)
    registerItem(2, passwordRef.current)
    registerItem(3, confirmPasswordRef.current)
    registerItem(4, submitRef.current)
  }, [registerItem])

  // Handle Enter key on last input field
  const handleConfirmPasswordKeyDown = (e) => {
    if (e.key === 'Enter' && focusedIndex === 3) {
      handleSubmit()
    }
  }

  const inputStyles = {
    mb: 3,
    '& .MuiInputBase-root': {
      height: '72px',
      fontSize: '1.3rem',
      backgroundColor: '#1c1c21',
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
        borderColor: '#ef4444',
        borderWidth: '3px',
      },
    },
    '& .MuiInputLabel-root.Mui-focused': {
      color: '#ef4444',
    },
  }

  const inputPropsStyles = {
    sx: {
      '&:focus-within': {
        boxShadow: '0 0 0 4px rgba(255, 0, 0, 0.3)',
      },
    },
  }

  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 3,
        background: 'radial-gradient(900px 500px at 50% -10%, rgba(239,68,68,0.18), transparent 60%), #0a0a0b',
      }}
    >
      <Container maxWidth="xs" sx={{ maxWidth: "420px !important" }}>
        <Box
          sx={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
          }}
        >
          <Box
            sx={{
              width: 56,
              height: 56,
              borderRadius: '16px',
              background: 'linear-gradient(135deg, #ef4444 0%, #fb7185 100%)',
              display: 'grid',
              placeItems: 'center',
              mb: 2.5,
              boxShadow: '0 12px 40px rgba(239,68,68,0.35)',
            }}
          >
            <GraphicEqRounded sx={{ fontSize: 32, color: '#fff' }} />
          </Box>
          <Typography component="h1" sx={{ mb: 0.5, color: '#f4f4f5', fontWeight: 800, fontSize: '1.9rem', letterSpacing: '-0.03em' }}>
            Xandfy
          </Typography>
          <Typography
            component="h2"
            variant="h4"
            sx={{
              mb: 4,
              fontSize: '2.5rem',
              color: '#ffffff',
            }}
          >
            Sign up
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
          <Box component="form" onSubmit={handleSubmit} sx={{ width: '100%' }}>
            <TextField
              inputRef={usernameRef}
              margin="normal"
              required
              fullWidth
              label="Username"
              autoComplete="username"
              inputProps={{ autoCapitalize: 'none', autoCorrect: 'off', spellCheck: false }}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              sx={inputStyles}
              InputProps={inputPropsStyles}
            />
            <TextField
              inputRef={emailRef}
              margin="normal"
              required
              fullWidth
              label="Email"
              type="email"
              autoComplete="email"
              inputProps={{ autoCapitalize: 'none', autoCorrect: 'off', spellCheck: false }}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              sx={inputStyles}
              InputProps={inputPropsStyles}
            />
            <TextField
              inputRef={passwordRef}
              margin="normal"
              required
              fullWidth
              label="Password"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              sx={inputStyles}
              InputProps={inputPropsStyles}
            />
            <TextField
              inputRef={confirmPasswordRef}
              margin="normal"
              required
              fullWidth
              label="Confirm Password"
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              onKeyDown={handleConfirmPasswordKeyDown}
              sx={{
                ...inputStyles,
                mb: 4,
              }}
              InputProps={inputPropsStyles}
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
                backgroundColor: '#ef4444',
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
              {loading ? 'Creating account...' : 'Sign Up'}
            </Button>
            <Box sx={{ textAlign: 'center' }}>
              <Link
                component={RouterLink}
                to="/login"
                sx={{
                  fontSize: '1.2rem',
                  color: '#ffffff',
                  textDecoration: 'none',
                  '&:hover': {
                    color: '#ef4444',
                  },
                }}
              >
                Already have an account? Sign in
              </Link>
            </Box>
          </Box>
        </Box>
      </Container>
    </Box>
  )
}

export default Register
