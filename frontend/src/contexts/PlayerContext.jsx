import { createContext, useContext, useState, useRef, useEffect } from 'react'
import api from '../api/axios'
import { useOffline } from './OfflineContext'
import { API_BASE } from '../api/base'

const PlayerContext = createContext()

export const usePlayer = () => {
  const context = useContext(PlayerContext)
  if (!context) {
    throw new Error('usePlayer must be used within PlayerProvider')
  }
  return context
}

export const PlayerProvider = ({ children }) => {
  const [currentTrack, setCurrentTrack] = useState(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [duration, setDuration] = useState(0)
  const [currentTime, setCurrentTime] = useState(0)
  const [queue, setQueue] = useState([])
  const [currentIndex, setCurrentIndex] = useState(-1)
  const audioRef = useRef(new Audio())
  const offline = useOffline()
  const videoRef = useRef(null) // For video playback

  useEffect(() => {
    const audio = audioRef.current

    const handleLoadedMetadata = () => {
      setDuration(audio.duration)
    }

    const handleTimeUpdate = () => {
      setCurrentTime(audio.currentTime)
    }

    const handleEnded = () => {
      playNext()
    }

    audio.addEventListener('loadedmetadata', handleLoadedMetadata)
    audio.addEventListener('timeupdate', handleTimeUpdate)
    audio.addEventListener('ended', handleEnded)

    return () => {
      audio.removeEventListener('loadedmetadata', handleLoadedMetadata)
      audio.removeEventListener('timeupdate', handleTimeUpdate)
      audio.removeEventListener('ended', handleEnded)
    }
  }, [currentIndex, queue])

  const recordPlay = (trackId) => {
    api.post(`/tracks/${trackId}/play`).catch(() => {})
  }

  const playTrack = async (track, trackQueue = [], startIndex = 0) => {
    try {
      const backendUrl = API_BASE
      const token = localStorage.getItem('token')
      let streamUrl = `${backendUrl}/tracks/${track.id}/stream?token=${token}`
      // Saved on this device? Play the local copy (works offline, saves data)
      if (offline?.downloads[track.id]) {
        const local = await offline.mediaUrl(track.id)
        if (local) streamUrl = local
      }

      const isVideo = track.media_type === 'video'

      if (isVideo) {
        setCurrentTrack(track)
        setQueue(trackQueue.length > 0 ? trackQueue : [track])
        setCurrentIndex(startIndex)
        setIsPlaying(true)
      } else {
        audioRef.current.pause()
        audioRef.current.src = streamUrl
        setCurrentTrack(track)
        setQueue(trackQueue.length > 0 ? trackQueue : [track])
        setCurrentIndex(startIndex)

        await audioRef.current.play()
        setIsPlaying(true)
      }

      recordPlay(track.id)
    } catch (error) {
      console.error('Error playing track:', error)
      setIsPlaying(false)
    }
  }

  const togglePlayPause = async () => {
    if (isPlaying) {
      audioRef.current.pause()
      setIsPlaying(false)
    } else {
      await audioRef.current.play()
      setIsPlaying(true)
    }
  }

  const playNext = () => {
    if (currentIndex < queue.length - 1) {
      const nextIndex = currentIndex + 1
      playTrack(queue[nextIndex], queue, nextIndex)
    }
  }

  const playPrevious = () => {
    if (currentIndex > 0) {
      const prevIndex = currentIndex - 1
      playTrack(queue[prevIndex], queue, prevIndex)
    }
  }

  const seek = (time) => {
    audioRef.current.currentTime = time
    setCurrentTime(time)
  }

  const value = {
    currentTrack,
    setCurrentTrack,
    isPlaying,
    setIsPlaying,
    duration,
    currentTime,
    queue,
    setQueue,
    playTrack,
    togglePlayPause,
    playNext,
    playPrevious,
    seek
  }

  return <PlayerContext.Provider value={value}>{children}</PlayerContext.Provider>
}
