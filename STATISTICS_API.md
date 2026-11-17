# Statistics API Endpoints

## Resumo

Novos endpoints foram criados no backend para fornecer estatísticas detalhadas sobre tracks (áudio e vídeo), melhorando a performance e centralizando os cálculos no servidor.

## Endpoints Criados

### 1. GET `/tracks/stats/overview`

Retorna estatísticas gerais de todos os tracks (áudio e vídeo).

**Autenticação:** Requerida

**Response:**
```json
{
  "audio": {
    "count": 1523,
    "total_seconds": 451800,
    "total_hours": 125.5
  },
  "video": {
    "count": 234,
    "total_seconds": 152280,
    "total_hours": 42.3
  }
}
```

**Campos:**
- `count` - Número total de tracks
- `total_seconds` - Duração total em segundos
- `total_hours` - Duração total em horas (arredondado para 1 casa decimal)

**Uso:**
```javascript
const response = await api.get('/tracks/stats/overview')
console.log(response.data.audio.count) // 1523
console.log(response.data.video.total_hours) // 42.3
```

---

### 2. GET `/tracks/stats/videos`

Retorna estatísticas específicas de vídeos.

**Autenticação:** Requerida

**Response:**
```json
{
  "count": 234,
  "total_seconds": 152280,
  "total_hours": 42.3,
  "total_minutes": 2538
}
```

**Campos:**
- `count` - Número total de vídeos
- `total_seconds` - Duração total em segundos
- `total_hours` - Duração total em horas (arredondado para 1 casa decimal)
- `total_minutes` - Duração total em minutos (inteiro)

**Uso:**
```javascript
const response = await api.get('/tracks/stats/videos')
console.log(`${response.data.count} videos`) // "234 videos"
console.log(`${response.data.total_hours}h`) // "42.3h"
```

---

### 3. GET `/tracks/stats/audio`

Retorna estatísticas específicas de áudio.

**Autenticação:** Requerida

**Response:**
```json
{
  "count": 1523,
  "total_seconds": 451800,
  "total_hours": 125.5,
  "total_minutes": 7530
}
```

**Campos:**
- `count` - Número total de faixas de áudio
- `total_seconds` - Duração total em segundos
- `total_hours` - Duração total em horas (arredondado para 1 casa decimal)
- `total_minutes` - Duração total em minutos (inteiro)

**Uso:**
```javascript
const response = await api.get('/tracks/stats/audio')
console.log(`${response.data.count} tracks`) // "1523 tracks"
console.log(`${response.data.total_hours}h`) // "125.5h"
```

---

## Benefícios

### Performance
- **Cálculos no servidor:** Usa SQL agregado (SUM) em vez de iterar arrays no frontend
- **Cache potencial:** Estatísticas podem ser cacheadas no futuro
- **Menos dados transferidos:** Envia apenas estatísticas, não todos os tracks

### Manutenibilidade
- **Lógica centralizada:** Cálculos em um único lugar (backend)
- **Consistência:** Mesmos cálculos usados em todo o sistema
- **Facilita testes:** Endpoints testáveis independentemente

### Escalabilidade
- **Independente da quantidade de tracks:** Queries SQL otimizadas
- **Reduz carga no frontend:** Especialmente importante para muitos vídeos
- **Permite otimizações futuras:** Índices, views materializadas, etc.

---

## Implementação Frontend

### Página Videos (`pages/Videos.jsx`)

Agora busca estatísticas do backend:

```javascript
const [stats, setStats] = useState(null)

useEffect(() => {
  fetchVideos()
  fetchStats()  // Nova função
}, [])

const fetchStats = async () => {
  try {
    const response = await api.get('/tracks/stats/videos')
    setStats(response.data)
  } catch (error) {
    console.error('Error fetching video stats:', error)
  }
}
```

Exibe estatísticas:

```jsx
{!loading && stats && stats.count > 0 && (
  <Box sx={{ display: 'flex', gap: 3 }}>
    <Box>
      <VideoLibrary />
      <Typography>
        <strong>{stats.count}</strong> videos
      </Typography>
    </Box>
    <Box>
      <AccessTime />
      <Typography>
        <strong>{stats.total_hours}h</strong> total watch time
      </Typography>
    </Box>
  </Box>
)}
```

---

## Uso Recomendado

### Homepage
Use `/tracks/stats/overview` para cards de resumo:
```javascript
const statsRes = await api.get('/tracks/stats/overview')
// Mostra stats.audio e stats.video em cards separados
```

### Página Videos
Use `/tracks/stats/videos` para estatísticas específicas:
```javascript
const statsRes = await api.get('/tracks/stats/videos')
// Mostra count e total_hours
```

### Página Library (futuro)
Use `/tracks/stats/audio` para estatísticas de música:
```javascript
const statsRes = await api.get('/tracks/stats/audio')
// Mostra estatísticas de música
```

---

## Considerações Técnicas

### Performance de Queries
Os endpoints usam queries SQL otimizadas:

```python
# Eficiente: usa COUNT e SUM agregados
video_count = db.query(Track).filter(Track.media_type == "video").count()
total_duration = db.query(func.sum(Track.duration)).filter(
    Track.media_type == "video"
).scalar()
```

### Tratamento de Valores Nulos
- Duração nula é filtrada: `Track.duration.isnot(None)`
- Resultado nulo é tratado: `.scalar() or 0`

### Cache Futuro (Opcional)
Para melhorar ainda mais a performance:

```python
# Adicionar Redis ou cache in-memory
from functools import lru_cache
from datetime import datetime, timedelta

@router.get("/stats/videos")
@cache(expire=300)  # 5 minutos
def get_video_stats(...):
    # ... código existente
```

---

## Testes

### Teste Manual
```bash
# Com curl
curl -H "Authorization: Bearer YOUR_TOKEN" \
  http://localhost:8547/tracks/stats/videos

# Com httpie
http GET localhost:8547/tracks/stats/videos \
  Authorization:"Bearer YOUR_TOKEN"
```

### Teste no Frontend
1. Abra o DevTools (F12)
2. Vá na aba Network
3. Navegue para /videos
4. Verifique se a chamada para `/tracks/stats/videos` retorna dados corretos

---

## Próximos Passos

- [ ] Adicionar cache para estatísticas
- [ ] Criar endpoint de estatísticas por canal
- [ ] Adicionar estatísticas de resolução de vídeo
- [ ] Estatísticas por período (dia/semana/mês)
- [ ] Gráficos de crescimento da biblioteca
- [ ] Exportar relatórios em CSV/JSON
