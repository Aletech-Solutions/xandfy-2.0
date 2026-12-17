import { useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { tvPlayer } from './ui'

const mini = (t) => ({ id: t.id, title: t.title, duration: t.duration, media_type: 'video', thumbnail_path: t.thumbnail_path, artist: t.artist, channel: t.channel })

// Start a track from a list: songs go to Now Playing, videos to fullscreen
export const usePlayItem = () => {
  const navigate = useNavigate()
  return useCallback(
    (item, list) => {
      const l = list && list.length ? list : [item]
      if (item.media_type === 'video') {
        const vids = l.filter((x) => x.media_type === 'video')
        const at = vids.findIndex((x) => x.id === item.id)
        const from = Math.max(0, at - 5)
        const slice = vids.slice(from, from + 120).map(mini)
        navigate(`/tv/watch/${item.id}`, { state: { list: slice, idx: at - from } })
      } else {
        const audio = l.filter((x) => x.media_type !== 'video')
        const at = Math.max(0, audio.findIndex((x) => x.id === item.id))
        tvPlayer.current?.playTrack(item, audio, at)
        navigate('/tv/now')
      }
    },
    [navigate],
  )
}

export const useTvPlayer = () => tvPlayer
