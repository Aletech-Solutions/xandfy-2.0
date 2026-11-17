# Xandfy 🎵

Uma aplicação web tipo Spotify que permite aos usuários fazer download de playlists do YouTube Music usando yt-dlp, armazenar faixas localmente, gerenciar playlists e fazer streaming de música do seu próprio servidor.

## ✨ Funcionalidades

### Autenticação & Usuários
- Registro e login de usuários
- Autenticação JWT
- Playlists privadas e pessoais por usuário
- Cada usuário só pode ver/gerenciar suas próprias playlists

### Integração com YouTube Music
- Cole a URL da playlist/álbum do YouTube Music
- Busca de metadados via yt-dlp
- Download automático de todas as faixas do YouTube usando yt-dlp
- Extração de metadados (título, artista, álbum, duração, capa)
- Armazenamento de arquivos de áudio no sistema de arquivos
- Metadados salvos no banco de dados
- Opção para criar automaticamente a playlist baixada como playlist pessoal

### Biblioteca de Música
- Biblioteca de música local completa
- Busca por:
  - Nome da música
  - Artista
  - Álbum
- Página de artista mostrando todas as faixas

### Playlists
- Criar playlists
- Atualizar playlists
- Deletar playlists
- Adicionar/remover faixas
- Playlists pessoais por usuário

### Player de Música
- Player HTML5 com controles completos
- Play/Pause
- Próxima/Anterior
- Barra de progresso com seek
- Exibição de faixa atual
- Fila de reprodução

## 🛠️ Stack Tecnológico

### Backend
- **Linguagem**: Python 3.11
- **Framework**: FastAPI
- **Autenticação**: JWT
- **ORM**: SQLAlchemy
- **Banco de Dados**: SQLite
- **Downloader de Música**: yt-dlp (extração de áudio do YouTube/YouTube Music)
- **Armazenamento**: Sistema de arquivos local

### Frontend
- **Framework**: React 18
- **Build Tool**: Vite
- **UI Library**: Material UI (MUI)
- **Gerenciamento de Estado**: React Context
- **Roteamento**: React Router v6
- **HTTP Client**: Axios

### Infraestrutura
- **Containerização**: Docker & Docker Compose
- **Proxy Reverso**: Nginx (para frontend em produção)

## 📁 Estrutura do Projeto

```
Xandfy-2.0/
├── backend/
│   ├── app/
│   │   ├── routers/
│   │   │   ├── auth.py          # Endpoints de autenticação
│   │   │   ├── tracks.py        # Endpoints de faixas e streaming
│   │   │   ├── artists.py       # Endpoints de artistas
│   │   │   ├── playlists.py     # Endpoints de playlists
│   │   │   └── youtube.py       # Import do YouTube Music
│   │   ├── __init__.py
│   │   ├── auth.py              # Lógica de autenticação JWT
│   │   ├── config.py            # Configurações da aplicação
│   │   ├── database.py          # Setup do banco de dados
│   │   ├── main.py              # App FastAPI principal
│   │   ├── models.py            # Modelos SQLAlchemy
│   │   └── schemas.py           # Schemas Pydantic
│   ├── Dockerfile
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── api/
│   │   │   └── axios.js         # Cliente API configurado
│   │   ├── components/
│   │   │   ├── Layout.jsx       # Layout principal
│   │   │   ├── Sidebar.jsx      # Navegação lateral
│   │   │   ├── Player.jsx       # Player de música
│   │   │   ├── TrackList.jsx    # Lista de faixas
│   │   │   └── ProtectedRoute.jsx
│   │   ├── contexts/
│   │   │   ├── AuthContext.jsx  # Contexto de autenticação
│   │   │   └── PlayerContext.jsx # Contexto do player
│   │   ├── pages/
│   │   │   ├── Login.jsx
│   │   │   ├── Register.jsx
│   │   │   ├── Home.jsx         # Página inicial com playlists
│   │   │   ├── Search.jsx       # Página de busca
│   │   │   ├── Library.jsx      # Biblioteca do usuário
│   │   │   ├── Playlist.jsx     # Visualização de playlist
│   │   │   └── Artist.jsx       # Página de artista
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   ├── theme.js             # Tema Material UI
│   │   └── index.css
│   ├── Dockerfile
│   ├── nginx.conf
│   ├── package.json
│   └── vite.config.js
├── docker-compose.yml
└── README.md
```

## 🚀 Como Executar

### Pré-requisitos
- Docker e Docker Compose instalados
- Ou: Node.js 18+ e Python 3.11+ para desenvolvimento local

### ⚡ Primeira Execução (IMPORTANTE!)

**Para uma primeira instalação sem erros, siga o guia completo:**
📖 **[FIRST_RUN_GUIDE.md](FIRST_RUN_GUIDE.md)** - Guia detalhado de primeira execução

### Início Rápido (Quick Start)

#### Linux/Mac:
```bash
# 1. Clone o repositório
git clone <repository-url>
cd Xandfy-2.0

# 2. Inicialize o projeto (cria pastas e configurações)
chmod +x init_project.sh build.sh
./init_project.sh

# 3. Build e inicie
./build.sh fast
docker-compose up -d
```

#### Windows (PowerShell):
```powershell
# 1. Clone o repositório
git clone <repository-url>
cd Xandfy-2.0

# 2. Inicialize o projeto (cria pastas e configurações)
.\init_project.ps1

# 3. Build e inicie
.\build.ps1 fast
docker-compose up -d
```

Acesse: **http://localhost:8548**

### Opção 1: Com Docker (Recomendado)

1. Clone o repositório:
```bash
git clone <repository-url>
cd Xandfy-2.0
```

2. Inicialize o projeto (NOVO! Previne erros na primeira execução):
```bash
# Linux/Mac
./init_project.sh

# Windows PowerShell
.\init_project.ps1
```

Isso criará automaticamente:
- ✅ Diretório `./database` para o banco de dados
- ✅ Diretório `./musics` com subpastas organizadas
- ✅ Arquivo `.env` com configurações padrão

3. Build os containers:
```bash
# Linux/Mac - Usando build script otimizado
./build.sh fast          # Build rápido (recomendado)
# ou
./build.sh standard      # Build normal
# ou
docker-compose build     # Build manual

# Windows PowerShell
.\build.ps1 fast         # Build rápido (recomendado)
```

4. Inicie os containers:
```bash
docker-compose up -d
```

5. Acesse a aplicação:
- Frontend: http://localhost:8548
- Backend API: http://localhost:8547
- Documentação API: http://localhost:8547/docs

### Opção 2: Desenvolvimento Local

#### Backend

1. Navegue até o diretório backend:
```bash
cd backend
```

2. Crie um ambiente virtual:
```bash
python -m venv venv
source venv/bin/activate  # No Windows: venv\Scripts\activate
```

3. Instale as dependências:
```bash
pip install -r requirements.txt
```

4. Crie um arquivo `.env` baseado no `.env.example`

5. Execute o servidor:
```bash
uvicorn app.main:app --reload
```

O backend estará disponível em http://localhost:8547

#### Frontend

1. Navegue até o diretório frontend:
```bash
cd frontend
```

2. Instale as dependências:
```bash
npm install
```

3. Execute o servidor de desenvolvimento:
```bash
npm run dev
```

O frontend estará disponível em http://localhost:8548

## 📚 API Endpoints

### Autenticação
- `POST /auth/register` - Registrar novo usuário
- `POST /auth/login` - Login (retorna token JWT)

### Faixas
- `GET /tracks/search?q=<query>` - Buscar faixas
- `GET /tracks/{track_id}` - Obter detalhes da faixa
- `GET /tracks/{track_id}/stream` - Stream de áudio da faixa

### Artistas
- `GET /artists` - Listar artistas
- `GET /artists/{artist_id}` - Obter detalhes do artista
- `GET /artists/{artist_id}/tracks` - Obter faixas do artista

### Playlists
- `GET /playlists` - Listar playlists do usuário
- `POST /playlists` - Criar nova playlist
- `GET /playlists/{playlist_id}` - Obter playlist com faixas
- `PUT /playlists/{playlist_id}` - Atualizar playlist
- `DELETE /playlists/{playlist_id}` - Deletar playlist
- `POST /playlists/{playlist_id}/tracks` - Adicionar faixa à playlist
- `DELETE /playlists/{playlist_id}/tracks/{track_id}` - Remover faixa da playlist

### YouTube Music
- `POST /youtube/import` - Criar job de download de playlist/álbum
- `GET /youtube/jobs/{job_id}` - Verificar status do job
- `GET /youtube/jobs/{job_id}/stream` - Stream de progresso em tempo real (SSE)

## 🗄️ Modelos do Banco de Dados

### User
- id, username, email, password_hash, created_at

### Artist
- id, name

### Album
- id, title, artist_id, cover_image_path

### Track
- id, title, artist_id, album_id, duration, file_path

### Playlist
- id, name, owner_id, is_personal, created_at

### PlaylistTrack
- id, playlist_id, track_id, order_index

## 🎨 Design

A interface foi inspirada no Spotify com:
- Tema escuro moderno
- Layout responsivo
- Sidebar para navegação
- Player fixo na parte inferior
- Cards para playlists e álbuns
- **Página de progresso de download em tempo real**
- Interface limpa e intuitiva

## 🔄 Sistema de Jobs

O Xandfy usa um sistema de jobs assíncronos para downloads:

1. **Criar Job**: Ao importar uma playlist, um job é criado
2. **Progresso em Tempo Real**: Server-Sent Events (SSE) transmitem progresso
3. **Visualização**: Página dedicada mostra cada música sendo baixada
4. **Track by Track**: Download sequencial com feedback instantâneo
5. **Tratamento de Erros**: Erros por track são reportados sem parar o processo

### Como funciona:

```
POST /spotify/import
  ↓
Job criado com UUID
  ↓
Redirect para /import/{jobId}
  ↓
SSE stream conecta
  ↓
Updates em tempo real:
  - Status: starting → fetching_metadata → downloading → completed
  - Progress: 0% → 100%
  - Track atual
  - Erros (se houver)
```

## 🔒 Segurança

- Senhas criptografadas com bcrypt
- Autenticação JWT para todas as rotas protegidas
- Validação de entrada em todas as APIs
- Proteção contra SQL injection via ORM
- CORS configurado adequadamente

## 📝 Notas Importantes

1. **yt-dlp**: Certifique-se de ter ffmpeg instalado (incluído no Dockerfile)
2. **Armazenamento**: Os arquivos de música são armazenados em `backend/music_files/`
3. **Banco de Dados**: SQLite é usado para simplicidade. Para produção, considere PostgreSQL
4. **Variáveis de Ambiente**: Altere `SECRET_KEY` em produção!
5. **Volumes**: Os dados são persistidos em volumes Docker para música e banco de dados
6. **URLs Suportadas**: YouTube, YouTube Music, playlists e vídeos individuais

## 🚧 Melhorias Futuras

- [ ] Suporte para upload de músicas
- [ ] Playlists compartilháveis
- [ ] Sistema de likes/favoritos
- [ ] Histórico de reprodução
- [ ] Modo aleatório e repetição
- [ ] Equalizer de áudio
- [ ] Suporte para lyrics
- [ ] Album art upload
- [ ] Modo offline
- [ ] WebSocket para sincronização em tempo real

## 📄 Licença

Este projeto é apenas para fins educacionais. Respeite os direitos autorais de música.

---

Desenvolvido com ❤️ usando FastAPI e React

## Offline downloads & installing Xandfy on your phone (PWA)

- Any song or video can be downloaded with the download button on its card
  (or "Download" on the video page). Downloads live on that device only and
  are listed under **Downloads** in the sidebar; they play without a
  connection. Over HTTPS they are streamed to disk (Cache API); over plain
  HTTP they are kept in IndexedDB.
- Installing the app and opening it offline needs HTTPS (browsers only allow
  service workers on secure origins). The `https` service in
  `docker-compose.yml` (Caddy, see `Caddyfile`) serves
  **https://192.168.0.13:8549** with its own certificate authority.

One-time setup per phone:
1. Open **http://192.168.0.13:8550/ca** and download `xandfy-root-ca.crt`.
2. Trust it:
   - Android: Settings > Security > Encryption & credentials > Install a
     certificate > CA certificate.
   - iPhone: open the file, Settings > General > VPN & Device Management >
     install the profile, then Settings > General > About > Certificate Trust
     Settings > enable full trust for it.
3. Open **https://192.168.0.13:8549**, log in, then "Install app" (Android
   Chrome menu) or Share > "Add to Home Screen" (iPhone Safari).
