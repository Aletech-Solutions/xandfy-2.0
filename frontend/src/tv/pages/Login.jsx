import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { PersonRounded, LockRounded } from '@mui/icons-material'
import { useAuth } from '../../contexts/AuthContext'
import { useAutofocus } from '../nav'
import { Btn } from '../ui'
import '../tv.css'
import { useLayoutEffect } from 'react'
import { useTvKeys } from '../nav'

// Login with the remote: Up/Down between fields, OK on a field opens the
// TV's on-screen keyboard, Down to Sign in, OK to submit.
const TVLogin = () => {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [u, setU] = useState('')
  const [pw, setPw] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  useLayoutEffect(() => {
    document.documentElement.classList.add('tv-mode')
    return () => document.documentElement.classList.remove('tv-mode')
  }, [])
  useTvKeys(() => {})
  useAutofocus(true)

  const submit = async () => {
    if (busy) return
    setErr('')
    setBusy(true)
    const r = await login(u.trim(), pw)
    setBusy(false)
    if (r.success) navigate('/', { replace: true })
    else setErr(typeof r.error === 'string' ? r.error : 'Login failed')
  }

  return (
    <div className="tv-root">
      <form
        className="tv-login"
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        <img src="/xandfy-logo.svg" alt="Xandfy" />
        <div className="tv-search">
          <PersonRounded />
          <input data-tv data-fid="u" data-tv-default="" value={u} onChange={(e) => setU(e.target.value)} placeholder="Username" autoCapitalize="none" autoCorrect="off" autoComplete="username" />
        </div>
        <div className="tv-search">
          <LockRounded />
          <input data-tv data-fid="p" type="password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="Password" autoComplete="current-password" />
        </div>
        {err ? <div className="tv-err">{err}</div> : null}
        <Btn fid="go" kind="primary" onClick={submit}>
          {busy ? 'Signing in...' : 'Sign in'}
        </Btn>
        <div className="tv-sub" style={{ textAlign: 'center' }}>
          Press OK on a field to open the keyboard
        </div>
      </form>
    </div>
  )
}

export default TVLogin
