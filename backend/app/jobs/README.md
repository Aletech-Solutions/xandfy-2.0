# Download Jobs System

Sistema de jobs assíncronos para download de playlists do Spotify com progresso em tempo real.

## Arquitetura

- **JobManager**: Gerencia todos os jobs de download
- **DownloadJob**: Executa o download de uma playlist track por track
- **Server-Sent Events (SSE)**: Stream de progresso em tempo real para o frontend

## Fluxo

1. **Criar Job**: `POST /spotify/import` - Cria um novo job e retorna `job_id`
2. **Stream Progress**: `GET /spotify/jobs/{job_id}/stream` - SSE stream com progresso em tempo real
3. **Check Status**: `GET /spotify/jobs/{job_id}` - Verificar status do job a qualquer momento

## Endpoints

### POST /spotify/import
Cria um novo job de download.

**Request:**
```json
{
  "playlist_url": "https://open.spotify.com/playlist/...",
  "create_playlist": true,
  "playlist_name": "My Playlist"
}
```

**Response:**
```json
{
  "message": "Download job created",
  "job_id": "uuid",
  "status": "starting"
}
```

### GET /spotify/jobs/{job_id}/stream
Stream de progresso usando Server-Sent Events.

**Response (SSE):**
```
data: {"status":"starting","message":"Iniciando download...","progress":0}

data: {"status":"fetching_metadata","message":"Buscando informações...","progress":5}

data: {"status":"downloading","message":"Baixando: Artist - Song","progress":20,"current":1,"total":10,"track_name":"Artist - Song"}

data: {"status":"downloading","message":"✓ Artist - Song","progress":30,"current":2,"total":10","downloaded":true}

data: {"status":"completed","message":"Download completo!","progress":100,"downloaded_count":10,"playlist_id":123}
```

### GET /spotify/jobs/{job_id}
Verificar status do job.

**Response:**
```json
{
  "job_id": "uuid",
  "status": "downloading",
  "progress": 45,
  "total_tracks": 20,
  "current_track": "Artist - Song",
  "downloaded_tracks": 9,
  "errors": [],
  "created_at": "2024-01-01T00:00:00"
}
```

## Estados do Job

- **starting**: Job iniciado
- **fetching_metadata**: Buscando informações da playlist
- **downloading**: Baixando tracks
- **completed**: Download completo
- **failed**: Erro no download

## Progresso em Tempo Real

O sistema envia updates via SSE para cada track:

- Nome da música sendo baixada
- Progresso (0-100%)
- Track atual / Total
- Status (sucesso/erro)
- Erros (se houver)

## Frontend Integration

O frontend conecta via EventSource:

```javascript
const eventSource = new EventSource(`/spotify/jobs/${jobId}/stream`)

eventSource.onmessage = (event) => {
  const data = JSON.parse(event.data)
  // Update UI with progress
}
```

## Exemplo de Uso

```bash
# 1. Criar job
curl -X POST http://localhost:8547/spotify/import \
  -H "Authorization: Bearer TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"playlist_url":"https://open.spotify.com/playlist/xxx","create_playlist":true}'

# Response: {"job_id":"abc123",...}

# 2. Stream progress
curl -N http://localhost:8547/spotify/jobs/abc123/stream \
  -H "Authorization: Bearer TOKEN"

# 3. Check status
curl http://localhost:8547/spotify/jobs/abc123 \
  -H "Authorization: Bearer TOKEN"
```
