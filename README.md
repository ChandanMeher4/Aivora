# AIvora — Neural Emotion Cinema Engine

Real-time web app that listens to your voice (or uploaded audio), detects emotion and subtext using Valence–Arousal–Dominance (VAD) vectors, rewrites dialogue for expressive delivery, synthesizes speech, and performs it back on an interactive 3D avatar (with a lightweight 2D SVG fallback).

---

## Architecture

```text
aivora/
├── packages/shared/        # Single source of truth: WS protocol, binary framing, Zod schemas, emotions
├── apps/
│   ├── web/                # React 19 + Vite 8 + Tailwind v4 + bundled TalkingHead 3D avatar
│   └── api/                # Hardened Node.js + Express 5 + WebSocket orchestrator (binary PCM streaming)
├── services/
│   └── tts-xtts/           # Optional FastAPI/Uvicorn XTTS v2 voice-clone microservice (Docker-ready)
├── experiments/
│   └── animation/          # Archived standalone VAD++ Python/Three.js prototype
├── .github/workflows/      # CI: syntax check, lint, unit tests, build, prod npm audit
└── docker-compose.yml      # Local container orchestration (Cloud TTS default, XTTS optional)
```

### Pipeline Flow

1. **Audio Input (`apps/web`)** — Live mic recording (cross-browser MIME fallback, live VU meter, 60s cap) or file upload (≤10 MB), plus client-side acoustic prosody extraction (RMS mean/peak/variance, silence ratio).
2. **Validation & STT (`apps/api`)** — Magic-byte audio sniffing, `ffprobe` duration check, `execFile` FFmpeg normalization in an isolated temp directory, then **Groq Whisper Large v3** transcription across 7 language modes.
3. **Single-Call Emotion & Subtext Director (`apps/api`)** — **Groq LLM (`openai/gpt-oss-120b` by default, configurable via `LLM_MODEL`)** extracts original/enhanced VAD vectors, phrase segments, `subtext_detected` contradiction flags, expressive dialogue with `[stage directions]`, and a comparative analysis report — validated with **Zod**.
4. **Voice Synthesis & Streaming (`apps/api` → `apps/web`)** — Streams even-byte-aligned binary `pcm_s16le` 44.1 kHz frames over WebSocket from **Cartesia Cloud TTS** (default, with word timestamps when available) or the optional **XTTS v2** worker (multipart upload, consent-gated, `X-Internal-Token` authenticated).
5. **Performance Playback (`apps/web`)** — Gentle peak normalization (`-1 dBFS`), timestamp/syllable-weighted lip-sync on the lazy-loaded **TalkingHead** 3D avatar (or automatic 2D SVG fallback), interactive **zero-cost demo mode**, replay, WAV export, and JSON report export.

---

## Local Development

### Prerequisites

- **Node.js ≥ 20** (npm ≥ 10)
- **FFmpeg** (including `ffprobe`) on `PATH`
- **Groq API Key** (required)
- **Cartesia API Key** (recommended for fast cloud TTS)
- **Python 3.10** (optional, only for local XTTS voice cloning)

### Setup

```bash
# 1. Install all workspace dependencies
npm install

# 2. Configure API environment
cp apps/api/.env.example apps/api/.env
# Fill in GROQ_API_KEY and CARTESIA_API_KEY

# 3. Start backend API & WebSocket server (ws://localhost:8080/ws)
npm run dev:api

# 4. In a second terminal, start frontend (http://localhost:5173)
npm run dev:web
```

> Vite proxies `/api` and `/ws` to `http://127.0.0.1:8080` automatically during local development. Even without the backend running, visitors can explore the **Zero-Cost Interactive Demos** right from the landing page.

### Optional: Local XTTS v2 Voice Clone Worker

```bash
cd services/tts-xtts
python -m venv .venv
# Windows: .\.venv\Scripts\activate
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
# Set ENABLE_VOICE_CLONE=true in apps/api/.env (and matching XTTS_INTERNAL_TOKEN)
uvicorn app:app --host 127.0.0.1 --port 5000 --workers 1
```

---

## Public Deployment Guide

| Component | Recommended Host | Key Env Vars |
| :--- | :--- | :--- |
| **`apps/web`** | Vercel / Cloudflare Pages (build `npm run build`, output `apps/web/dist`) | `VITE_API_URL`, `VITE_WS_URL`, optional `VITE_TURNSTILE_SITE_KEY`, `VITE_AVATAR_URL` |
| **`apps/api`** | Render / Railway / Fly.io (deploy using `apps/api/Dockerfile`) | `NODE_ENV=production`, `TRUST_PROXY=1`, `ALLOWED_ORIGINS=https://your-domain.com`, `GROQ_API_KEY`, `CARTESIA_API_KEY`, optional `TURNSTILE_SECRET_KEY` & `SESSION_SECRET` |
| **`services/tts-xtts`** *(optional)* | Modal / RunPod / GPU VM (`services/tts-xtts/Dockerfile`) | `XTTS_INTERNAL_TOKEN` (set matching value + `ENABLE_VOICE_CLONE=true` + `XTTS_SERVICE_URL` on `apps/api`) |

### Security Built-In

- Zero hardcoded secrets; Zod startup env validation
- `helmet`, explicit CORS & WebSocket `Origin` allowlists
- Optional Cloudflare Turnstile → HMAC-signed short-lived WebSocket tickets
- Per-IP connection limits, sliding-window minute/hour quotas, global concurrency semaphore
- WebSocket `maxPayload` cap, heartbeat/pong termination, idle timeout, backpressure protection, per-session abort/cancel
- Magic-byte upload validation, `ffprobe` duration limits, `execFile` FFmpeg (no shell interpolation), isolated temp directories deleted in `finally`
- Redacted structured logging via `pino`
- Mandatory consent dialog before voice cloning

---

## Scripts

```bash
npm run dev:api      # Start API with watch reload
npm run dev:web      # Start Vite dev server
npm run check:api    # Syntax-check packages/shared and apps/api
npm run lint         # ESLint check on apps/web
npm run test         # Run Node unit tests across workspaces
npm run build        # Production Vite build
npm run audit:prod   # Audit production dependencies
```

---

## Important Note on Legacy Git History

Earlier commits prior to this restructure contained a hardcoded ElevenLabs API key and binary audio artifacts. **Rotate/revoke any previously committed keys**, and consider rewriting git history with `git filter-repo` or pushing a clean orphan branch before making this repository public.
