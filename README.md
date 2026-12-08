# IntelliSaaS

[![CI](https://github.com/aynamaa/intellisaas/actions/workflows/ci.yml/badge.svg)](https://github.com/aynamaa/intellisaas/actions/workflows/ci.yml)

A fully local AI assistant: talk to it by voice, chat by text with saved history, and upload documents to get summaries and answers. Speech recognition, the language model, and speech synthesis all run on your own machine. No cloud AI API is needed.

## Features

- **Voice chat:** record a message, get a spoken reply (speech-to-text, LLM, text-to-speech).
- **Text chat** with saved conversations and a sidebar to reopen past chats.
- **Document Q&A:** upload a PDF, DOCX, DOC, or TXT file, get an automatic summary, and ask questions about it.
- **Authentication:** register, log in, and log out with JWT tokens.

## Architecture

```mermaid
flowchart LR
    Browser --> Frontend["Next.js frontend :3000"]
    Frontend --> API["FastAPI backend :8000"]
    API --> DB[("PostgreSQL 16")]
    API --> Whisper["faster-whisper (speech to text)"]
    API --> Piper["Piper (text to speech)"]
    API --> Ollama["Ollama on the host :11434"]
```

| Layer | Tech |
|---|---|
| Frontend | Next.js 16, React, Tailwind CSS, shadcn/ui |
| Backend | FastAPI, SQLAlchemy (async), Alembic, JWT auth |
| Database | PostgreSQL 16 |
| Speech to text | faster-whisper (`tiny` model, CPU) |
| Text to speech | Piper (`en_US-lessac-medium`) |
| LLM | Ollama (`llama3.2`, `llama3.2:1b`) |
| Packaging | Docker Compose |

## Quick start

Tested on Windows with Docker Desktop. The backend reaches Ollama through `host.docker.internal`, which Docker Desktop provides on Windows and macOS.

### 1. Install the prerequisites

- [Docker Desktop](https://www.docker.com/products/docker-desktop/)
- [Ollama](https://ollama.com/download)
- Git

### 2. Clone and pull the models

```powershell
git clone https://github.com/aynamaa/intellisaas.git
cd intellisaas
ollama pull llama3.2
ollama pull llama3.2:1b
```

The code uses both models, so pull both. Make sure Ollama is running.

### 3. Download the Piper voice

The voice files are large and not stored in the repo.

```powershell
New-Item -ItemType Directory -Force backend/piper_voices
$base = "https://huggingface.co/rhasspy/piper-voices/resolve/main/en/en_US/lessac/medium"
Invoke-WebRequest "$base/en_US-lessac-medium.onnx" -OutFile backend/piper_voices/en_US-lessac-medium.onnx
Invoke-WebRequest "$base/en_US-lessac-medium.onnx.json" -OutFile backend/piper_voices/en_US-lessac-medium.onnx.json
```

On macOS or Linux, download the same two files with `curl -L <url> -o <path>`.

### 4. Create your settings file

```powershell
Copy-Item backend/.env.example backend/.env
```

Open `backend/.env` and replace `JWT_SECRET_KEY=change-me` with a long random string, for example the output of:

```powershell
python -c "import secrets; print(secrets.token_hex(32))"
```

The AI keys in that file can stay empty.

### 5. Start everything

```powershell
docker compose up -d --build
```

The first build takes several minutes. On first start the backend also downloads the Whisper model, so wait for the log line `Application startup complete`:

```powershell
docker compose logs --tail 5 backend
```

### 6. Create the database tables (once)

```powershell
docker compose exec backend alembic upgrade head
```

### 7. Open the app

- App: <http://localhost:3000> (register an account, then log in)
- API docs: <http://localhost:8000/docs>

Pages: `/voice` (voice and text chat), `/documents` (upload and ask questions), `/login`, `/register`.

## Everyday commands

```powershell
docker compose stop        # stop, keep your data
docker compose up -d       # start again
docker compose down -v     # delete everything, including the database
```

## Project layout

```
backend/    FastAPI app, Alembic migrations, voice and AI services
frontend/   Next.js app (login, voice chat, documents)
docker-compose.yml
```

## Notes and known limitations

- **Speed:** everything runs on CPU. A voice reply takes about 30 seconds (roughly 3-8 s transcription, 10-15 s LLM, 5-12 s speech).
- **Transcription accuracy:** the Whisper `tiny` model is fast but mishears often. A larger model in `backend/app/services/voice_service.py` improves accuracy and adds latency.
- **Document Q&A has no memory:** each question is answered on its own, and the on-screen history resets when you switch documents.
- **Uploaded files:** document uploads are stored in the `uploads` Docker volume, so they survive restarts. `docker compose down -v` deletes them.
- **Ports:** PostgreSQL is published on host port 5433 so it does not clash with a local Postgres on 5432.
- **Dependency pin:** `av==18.0.0` is pinned in `backend/requirements.txt` because `av` 19 breaks `faster-whisper` 1.2.1.
- **Frontend API URL:** `NEXT_PUBLIC_API_URL` is baked into the frontend at build time (set in `docker-compose.yml`). Rebuild the frontend image after changing it.
- **Linux:** `host.docker.internal` needs an extra `extra_hosts` entry for the backend service. This setup is untested there.