import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { PlayArrowRounded, ShuffleRounded, SearchRounded } from '@mui/icons-material'
import api from '../../api/axios'
import { useAutofocus, nav } from '../nav'
import { Btn, BackBtn, Card, Grid, Item, ListItem, Row, usePaged } from '../ui'
import { usePlayItem } from '../play'

const sub = (t) => t.artist?.name || t.channel?.name || ''

// Small in-memory cache so Back to a screen is instant
const dataCache = new Map()
const useData = (key, fn) => {
  const hit = dataCache.get(key)
  const [data, setData] = useState(hit && Date.now() - hit.at < 180000 ? hit.v : null)
  useEffect(() => {
    if (data) return
    let alive = true
    fn()
      .then((v) => {
        dataCache.set(key, { at: Date.now(), v })
        alive && setData(v)
      })
      .catch(() => alive && setData(false))
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return data
}

export const Home = () => {
  const play = usePlayItem()
  const navigate = useNavigate()
  const d = useData('home', async () => {
    const [h, p] = await Promise.all([api.get('/recommendations/homepage'), api.get('/playlists', { params: { limit: 20 } })])
    return { ...h.data, playlists: p.data }
  })
  useAutofocus(!!d)
  if (d === null) return <div className="tv-loading">Loading...</div>
  if (d === false) return <div className="tv-empty">Could not load. Press Back and try again.</div>
  const trackRow = (title, key, list, wide) =>
    list && list.length ? (
      <Row title={title} key={key}>
        {list.map((t, i) => (
          <Card key={t.id} fid={`${key}-${t.id}`} item={t} wide={wide} subtitle={sub(t)} onClick={() => play(t, list)} />
        ))}
      </Row>
    ) : null
  const pls = (d.playlists || []).filter((p) => p.track_count > 0)
  return (
    <div>
      {trackRow('Continue listening', 'cont', d.continue_listening)}
      {trackRow('Recommended music', 'rec', d.recommended_tracks)}
      {trackRow('Videos for you', 'vid', d.recommended_videos, true)}
      {pls.length ? (
        <Row title="Your playlists">
          {pls.map((p) => (
            <Card key={p.id} fid={`pl-${p.id}`} entity="playlist" art={p.cover_track_ids?.[0]} title={p.name} subtitle={`${p.track_count} items`} onClick={() => navigate(`/tv/playlist/${p.id}`)} />
          ))}
        </Row>
      ) : null}
      {trackRow('New from your channels', 'sub', d.subscribed_new)}
      {d.recommended_channels?.length ? (
        <Row title="Channels to discover">
          {d.recommended_channels.map((c) => (
            <Card key={c.id} fid={`ch-${c.id}`} entity="channel" art={c.cover_track_id} title={c.name} subtitle={`${c.track_count} items`} onClick={() => navigate(`/tv/channel/${c.id}`)} />
          ))}
        </Row>
      ) : null}
    </div>
  )
}

const MediaGridPage = ({ title, mediaType, cols, rowRem, wide, sorts }) => {
  const play = usePlayItem()
  const [sort, setSort] = useState('recent')
  const key = `${mediaType}-${sort}`
  const L = usePaged(key, (skip, limit) => api.get('/tracks/search', { params: { media_type: mediaType, sort_by: sort, skip, limit } }).then((r) => r.data))
  useAutofocus(L.loaded)
  return (
    <div>
      <div className="tv-bar">
        <span className="tv-title" style={{ margin: 0, marginRight: '1rem' }}>
          {title}
        </span>
        {sorts.map(([k, label]) => (
          <Item key={k} fid={`sort-${k}`} className={`tv-chip${sort === k ? ' sel' : ''}`} onClick={() => setSort(k)}>
            {label}
          </Item>
        ))}
        <span className="tv-sub">{L.total ? `${L.total} items` : ''}</span>
      </div>
      <Grid
        id={`g-${key}`}
        items={L.items}
        cols={cols}
        rowRem={rowRem}
        more={L.more}
        has={L.has}
        loading={L.loading}
        render={(t, i) => <Card key={t.id} fid={`g-${key}:${i}`} defaultFocus={i === 0} item={t} wide={wide} subtitle={sub(t)} onClick={() => play(t, L.items)} />}
      />
    </div>
  )
}

export const Music = () => <MediaGridPage title="Music" mediaType="audio" cols={6} rowRem={15} sorts={[['recent', 'Recently added'], ['title', 'A to Z'], ['artist', 'Artist']]} />
export const Videos = () => <MediaGridPage title="Videos" mediaType="video" cols={4} rowRem={13.9} wide sorts={[['recent', 'Recently added'], ['title', 'A to Z']]} />

export const Search = () => {
  nav.fromTab = false // arriving from the tab bar: go straight to the text field
  const play = usePlayItem()
  const [q, setQ] = useState('')
  const [dq, setDq] = useState('')
  useEffect(() => {
    const t = setTimeout(() => setDq(q.trim()), 450)
    return () => clearTimeout(t)
  }, [q])
  const L = usePaged(`search-${dq}`, (skip, limit) => api.get('/tracks/search', { params: { q: dq, skip, limit } }).then((r) => r.data), 40)
  useAutofocus(true)
  return (
    <div>
      <div className="tv-search">
        <SearchRounded />
        <input
          data-tv
          data-fid="search-input"
          data-tv-default=""
          value={q}
          placeholder="Search songs, artists and videos"
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && setDq(q.trim())}
        />
      </div>
      <div className="tv-sub" style={{ padding: '0 0.3rem 0.2rem' }}>
        {dq ? `${L.total || 0} results for "${dq}"` : 'Latest additions. Press OK on the field to type, Down to browse.'}
      </div>
      <Grid
        id={`gs-${dq}`}
        items={L.items}
        cols={2}
        rowRem={6.2}
        more={L.more}
        has={L.has}
        loading={L.loading}
        render={(t, i) => <ListItem key={t.id} fid={`gs-${dq}:${i}`} item={t} onClick={() => play(t, L.items)} />}
      />
    </div>
  )
}

export const Playlists = () => {
  const navigate = useNavigate()
  const d = useData('playlists', () => api.get('/playlists', { params: { limit: 200 } }).then((r) => r.data))
  useAutofocus(!!d)
  if (d === null) return <div className="tv-loading">Loading...</div>
  const list = d || []
  return (
    <div>
      <div className="tv-title">Playlists</div>
      <Grid
        id="gpl"
        items={list}
        cols={5}
        rowRem={16.5}
        has={false}
        render={(p, i) => <Card key={p.id} fid={`gpl:${i}`} entity="playlist" art={p.cover_track_ids?.[0]} title={p.name} subtitle={`${p.track_count} items`} onClick={() => navigate(`/tv/playlist/${p.id}`)} />}
      />
    </div>
  )
}

const shuffleArr = (a) => {
  const r = [...a]
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[r[i], r[j]] = [r[j], r[i]]
  }
  return r
}

const TrackListHeader = ({ title, subtitle, items, play, back }) => (
  <div>
    <div className="tv-bar">
      <BackBtn onClick={back} />
    </div>
    <div className="tv-title" style={{ marginLeft: '0.4rem' }}>
      {title}
    </div>
    <div className="tv-sub" style={{ marginLeft: '0.4rem' }}>
      {subtitle}
    </div>
    <div className="tv-bar">
      <Btn fid="play-all" kind="primary" icon={PlayArrowRounded} defaultFocus onClick={() => items.length && play(items[0], items)}>
        Play
      </Btn>
      <Btn fid="shuffle-all" icon={ShuffleRounded} onClick={() => items.length && (() => { const s = shuffleArr(items); play(s[0], s) })()}>
        Shuffle
      </Btn>
    </div>
  </div>
)

export const Playlist = () => {
  const { id } = useParams()
  const navigate = useNavigate()
  const play = usePlayItem()
  const d = useData(`playlist-${id}`, () => api.get(`/playlists/${id}`, { params: { limit: 500 } }).then((r) => r.data))
  useAutofocus(d !== null)
  if (d === null) return <div className="tv-loading">Loading...</div>
  if (!d) return <div className="tv-empty">Playlist not found</div>
  const items = d.tracks || []
  return (
    <div>
      <TrackListHeader title={d.name} subtitle={`${items.length} items`} items={items} play={play} back={() => navigate(-1)} />
      <Grid id={`gp${id}`} items={items} cols={2} rowRem={6.2} has={false} render={(t, i) => <ListItem key={`${t.id}-${i}`} fid={`gp${id}:${i}`} item={t} onClick={() => play(t, items)} />} />
    </div>
  )
}

export const Channels = () => {
  const navigate = useNavigate()
  const L = usePaged('channels', (skip, limit) => api.get('/channels', { params: { skip, limit, sort_by: 'created_at' } }).then((r) => r.data), 40)
  useAutofocus(L.loaded)
  return (
    <div>
      <div className="tv-title">Channels</div>
      <Grid
        id="gch"
        items={L.items}
        cols={5}
        rowRem={16.5}
        more={L.more}
        has={L.has}
        loading={L.loading}
        render={(c, i) => <Card key={c.id} fid={`gch:${i}`} entity="channel" art={c.cover_track_id} title={c.name} subtitle={`${c.track_count} items`} onClick={() => navigate(`/tv/channel/${c.id}`)} />}
      />
    </div>
  )
}

export const Channel = () => {
  const { id } = useParams()
  const navigate = useNavigate()
  const play = usePlayItem()
  const ch = useData(`channel-${id}`, () => api.get(`/channels/${id}`).then((r) => r.data))
  const L = usePaged(`channel-tracks-${id}`, (skip, limit) => api.get(`/channels/${id}/tracks`, { params: { skip, limit } }).then((r) => r.data), 60)
  useAutofocus(L.loaded && ch !== null)
  return (
    <div>
      <TrackListHeader title={ch?.name || 'Channel'} subtitle={L.total ? `${L.total} items` : ''} items={L.items} play={play} back={() => navigate(-1)} />
      <Grid id={`gc${id}`} items={L.items} cols={2} rowRem={6.2} more={L.more} has={L.has} loading={L.loading} render={(t, i) => <ListItem key={t.id} fid={`gc${id}:${i}`} item={t} onClick={() => play(t, L.items)} />} />
    </div>
  )
}

