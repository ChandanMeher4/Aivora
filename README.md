<div align="center">
  <img src="apps/web/public/og-image.png" alt="AIvora — The art of what is left unsaid." width="100%" />

  <p><strong>AIvora</strong> — a single-turn voice-direction studio that listens to how a line is spoken,<br />surfaces emotion and subtext, rewrites the line with dramatic direction, and performs it back.</p>

  <p>
    <a href="https://aivora-one-psi.vercel.app">Live Studio</a>
    &nbsp;&middot;&nbsp;
    <a href="https://aivora-one-psi.vercel.app/demo/hidden-subtext">Hidden Subtext Demo</a>
    &nbsp;&middot;&nbsp;
    <a href="https://aivora-api.onrender.com/api/capabilities">API Capabilities</a>
    &nbsp;&middot;&nbsp;
    <a href="https://github.com/ChandanMeher4/Aivora/actions/workflows/ci.yml">
      <img src="https://github.com/ChandanMeher4/Aivora/actions/workflows/ci.yml/badge.svg" alt="CI" valign="middle" />
    </a>
  </p>
</div>

---

## Overview

AIvora is not a chatbot and never replies in character. Given one recorded or uploaded spoken line (up to 60 seconds / 10 MiB), it transcribes what was said, measures acoustic prosody in the browser, analyzes emotional intent and possible contradiction between wording and tone, rewrites the **same** line with vocal cues and pacing marks, synthesizes expressive speech, and drives a frame-locked 3D avatar (or a 2D audio-reactive Acoustic Aperture) from a single playback clock.

### What problem it solves

Plain speech-to-text drops how a line was delivered. Text-only rewriting ignores silence, flatness, and vocal energy. AIvora pairs client-side signal measurements (`rmsMean`, `rmsPeak`, `rmsVariance`, `silenceRatio`) with transcript text in a single structured LLM call, producing both a readable directed script and a synthesized performance calibrated to the underlying valence, arousal, and dominance (VAD) shift.

---

## Try It Without Signing In

Three pre-rendered performances synthesized once with Cartesia `sonic-latest` are bundled directly in `apps/web/public/demos/` with real 76-bar peak envelopes and word-level timestamps — zero live API calls required:

| Demo | Route | Voice | Duration | Emotional Arc | Subtext |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Hidden Subtext** | [`/demo/hidden-subtext`](https://aivora-one-psi.vercel.app/demo/hidden-subtext) | Lauren | `8.96 s` | Neutral/politeness → Frustrated (`V −0.25 → −0.72`) | Detected (flat delivery vs. congratulatory text) |
| **Quiet Breakthrough** | [`/demo/quiet-breakthrough`](https://aivora-one-psi.vercel.app/demo/quiet-breakthrough) | Leo | `5.36 s` | Melancholic → Hopeful/Excited (`A 0.32 → 0.82`) | None |
| **Last Goodbye** | [`/demo/last-goodbye`](https://aivora-one-psi.vercel.app/demo/last-goodbye) | Marian | `6.08 s` | Hopeful → Sad (`D −0.45 → −0.78`) | None |

---

## Architecture

```mermaid
flowchart LR
    subgraph Client ["apps/web (Vercel)"]
        REC["Mic / Upload<br/>(<=10 MiB, 60 s)"]
        PRO["Web Audio Prosody<br/>& Peak Extraction"]
        CLK["Unified &lt;audio&gt; Clock<br/>(60 fps rAF)"]
        AV3["3D TalkingHead Avatar<br/>(realtime morphs)"]
        AV2["2D Acoustic Aperture<br/>(VAD + envelope SVG)"]
    end

    subgraph Edge ["Security Gate"]
        CF["Cloudflare Turnstile<br/>POST /api/session"]
    end

    subgraph API ["apps/api (Render · Docker)"]
        WS["Express 5 + WS /ws<br/>(HMAC ticket, Origin, limits)"]
        FF["FFmpeg / ffprobe<br/>(isolated temp dir)"]
        STT["Groq Whisper Large v3"]
        DIR["Groq LLM Director<br/>(openai/gpt-oss-120b + Zod)"]
    end

    subgraph TTS ["Synthesis Providers"]
        CAR["Cartesia sonic-latest<br/>(6 voices + timestamps)"]
        XTTS["services/tts-xtts (Modal)<br/>XTTS v2 zero-shot clone"]
    end

    REC --> PRO --> WS
    Client <--> CF
    CF --> WS
    WS --> FF --> STT --> DIR
    DIR --> CAR
    DIR --> XTTS
    CAR -->|"0x01 + pcm_s16le 44.1 kHz"| CLK
    XTTS -->|"0x01 + pcm_s16le 44.1 kHz"| CLK
    CLK --> AV3
    CLK --> AV2
```

### Design decisions worth noting

- **Single-clock playback sync.** Both pre-rendered MP3 demos and synthesized live WAV takes play through one `<audio>` element driven by a 60 fps `requestAnimationFrame` loop. That single clock updates the stage timecode, the horizontal waveform bar, the synchronized script word highlight, the 2D Acoustic Aperture geometry, and the 3D avatar mouth shapes — so Play, Pause, Seek, Replay (`R`), and mid-playback `2D ↔ 3D` toggles stay locked together.
- **Zero-lag 3D lip-sync.** `@met4citizen/talkinghead`'s built-in `setValue()` routes through exponential smoothing (`acc = 0.01 / s²`), which is far too slow for 65–90 ms phonemes. `CinemaAvatar.jsx` statically bundles `LipsyncEn` (avoiding Vite dropping dynamic string imports), pre-compiles word timestamps into Oculus viseme events, and drives `mtAvatar[key].realtime` directly with custom attack/release crossfading (`20 ms` / `44 ms`), subtle `jawOpen` blending, and automatic relaxation of mood-baseline lip clamps (such as `angry`'s `mouthRollLower`, `mouthShrugLower`, and `jawForward`) only while speaking.
- **Acoustic Aperture instead of synthetic line-art.** The 2D mode is a calibrated optical-iris SVG instrument driven by static VAD vectors at rest and live normalized audio envelope energy during playback (expanding ripple ring, harmonic lobes, 15 equalizer bars, orbiting VAD marker).
- **Split serverless gateway for XTTS v2.** On Modal, `GET /health` runs on a tiny CPU function (`0.25 vCPU`, ~10 ms warm) so Render's `/api/capabilities` check never wakes the XTTS worker. Only `POST /clone` invokes `XTTSWorker` (weights cached in a persistent Modal Volume `aivora-xtts-cache`, scaled down to 0 after 2 minutes idle).

---

## Core Features

### Studio & Editorial Interface
- Warm ivory canvas (`#F4F0E8`), paper cards (`#FBF9F5`), sand controls (`#E9E2D7`), espresso ink (`#28241F`), and muted terracotta accents (`#A96049`) framing a single charcoal (`#191817`) performance stage.
- Typography: `Newsreader` (serif editorial display & scripts), `DM Sans` (UI copy), `IBM Plex Mono` (timecodes, VAD figures, metadata), with `Noto Sans Devanagari` fallback for Hindi.
- URL-addressable views: `/`, `/studio`, and `/demo/<slug>` with back/forward support.
- Drag-and-drop uploads (`WAV`, `MP3`, `WebM`, `M4A`, `OGG`, `FLAC`), live 18-bar mic VU meter, seekable sample-based waveforms for both original and directed audio, session take reel (`Take 01`, `Take 02`, ... up to 8 takes in browser memory), fullscreen stage, keyboard shortcuts (`Space` record/stop, `R` replay, `Esc` exit fullscreen), and WAV / JSON exports.

### Emotion & Subtext Direction
- Single-call structured output validated by Zod (`packages/shared/src/schemas.js`).
- 12 canonical emotions: `happy`, `sad`, `angry`, `fearful`, `neutral`, `excited`, `frustrated`, `melancholic`, `hopeful`, `anxious`, `confident`, `confused`.
- Diverging `−1.00 .. +1.00` VAD axes comparing original vs. directed performance across **Valence**, **Arousal**, and **Dominance**.
- Segment-level breakdown with intensity bars, director's note, and inline subtext explanation when phrasing conflicts with delivery.
- Side-by-side script comparison with terracotta `[stage directions]`, emphasized words, **Compare changes** diff view, and live spoken-word highlighting.

### Voices & Languages

| Voice | ID | Gender | Character |
| :--- | :--- | :--- | :--- |
| **Lauren** *(default)* | `a33f7a4c-100f-41cf-a1fd-5822e8fc253f` | F | Expressive — storytelling & dramatic narration |
| **Marian** | `26403c37-80c1-4a1a-8692-540551ca2ae5` | F | Calm & poised — measured pacing & quiet authority |
| **Tessa** | `6ccbfb76-1fc6-48f7-b71d-91ac6298247b` | F | Warm — friendly & conversational |
| **Wendy** | `e7cc2b3d-b862-49a1-ac63-cb578c74daa1` | F | Crisp — clear & upbeat articulation |
| **Leo** | `0834f3df-e650-4766-a20c-5a93a43aa6e3` | M | Warm — genuine & approachable |
| **Marcus** | `9301949d-b7cd-40d9-a246-5a4430992d6b` | M | Dramatic — composed & resonant |

Supported language selections: `auto` (Auto-Detect), `en` (English), `hi` (Hindi), `es` (Spanish), `fr` (French), `de` (German), `ja` (Japanese).

Optional **XTTS v2 zero-shot voice cloning** is consent-gated in the UI (`ConsentModal.jsx`) and server-enforced (`CONSENT_REQUIRED` / `VOICE_CLONE_DISABLED`). Reference clips are trimmed cleanly to 30 seconds via `ffmpeg -t 30` before synthesis.

---

## Repository Structure

```text
AIvora/
├── packages/
│   └── shared/                 # Single source of truth for protocol, schemas, voices, emotions
│       ├── src/
│       │   ├── emotions.js     # 12 emotions, avatar mood & gesture maps, 7 languages
│       │   ├── protocol.js     # WS events, error codes, hard limits, 0x01 PCM framing
│       │   ├── schemas.js      # Zod validation & director output normalization
│       │   └── voices.js       # Curated Cartesia voice allowlist
│       └── test/
├── apps/
│   ├── web/                    # React 19 + Vite 8 + Tailwind v4 + TalkingHead 3D
│   │   ├── public/
│   │   │   ├── demos/          # Pre-rendered Cartesia MP3 demos
│   │   │   ├── favicon.svg
│   │   │   └── og-image.png
│   │   ├── src/
│   │   │   ├── components/     # analytics, avatar, landing, layout, script, studio
│   │   │   ├── config/env.js
│   │   │   ├── hooks/          # useAivoraSocket, useAppRoute, useAudioRecorder, useKeyboardShortcuts
│   │   │   ├── lib/            # audio, demos, lipSync, scriptDiff
│   │   │   └── styles/         # tokens.css, globals.css
│   │   ├── test/
│   │   └── vercel.json
│   └── api/                    # Node.js + Express 5 + ws backend
│       ├── src/
│       │   ├── config/env.js   # Zod-validated environment config
│       │   ├── middleware/     # errorHandler, originCheck, rateLimiter
│       │   ├── pipeline/       # runPipeline.js (STT -> Director -> TTS)
│       │   ├── routes/         # /api/health, /api/capabilities, /api/session
│       │   ├── services/       # sttService, directorService, cartesiaService, xttsClient
│       │   ├── utils/          # audio, errors, logger, retry
│       │   ├── ws/             # socketServer, sessionHandler
│       │   └── server.js
│       ├── test/
│       └── Dockerfile
├── services/
│   └── tts-xtts/               # Optional XTTS v2 voice-clone worker
│       ├── app.py              # Standalone FastAPI/Uvicorn container (Docker / RunPod)
│       ├── modal_app.py        # Serverless Modal deployment (CPU default, T4 GPU option)
│       ├── Dockerfile
│       ├── requirements.txt    # Pinned coqui-tts==0.26.2 + torch 2.4–2.6
│       ├── README.md
│       └── tests/test_app.py
├── experiments/
│   └── animation/              # Archived standalone Python / Three.js prototype
├── .github/workflows/ci.yml    # CI: syntax check, lint, tests, build, Python compile, audit
├── docker-compose.yml          # Local API + optional voice-clone profile
└── render.yaml                 # Render Blueprint for apps/api
```

---

## API & WebSocket Protocol

### HTTP Endpoints

| Method | Path | Purpose |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Liveness check (`{ status: "ok", timestamp }`). |
| `GET` | `/api/capabilities` | Reports `cloudTtsConfigured`, `sttConfigured`, `voiceCloneEnabled`, `voiceCloneAvailable`, `requiresTicket`, hard limits, languages, and curated voice allowlist. |
| `POST` | `/api/session` | Exchanges a Cloudflare Turnstile token for a 120 s HMAC-SHA256 WebSocket ticket (rate-limited: 15 req/min/IP). Returns `{ required: false, ticket: null }` when Turnstile is disabled. |

### WebSocket `/ws`

Connect with `?ticket=<hmac-ticket>` when `requiresTicket` is `true`.

- **Client → Server (JSON):** `config` (language, voiceId, useVoiceClone, consentGranted, prosody), `cancel`, `ping`.
- **Client → Server (Binary):** Raw recorded or uploaded audio bytes (`512 B` – `10 MiB`, max `60 s`).
- **Server → Client (JSON):** `session_ready`, `status`, `transcript`, `director_result`, `tts_progress`, `audio_meta`, `audio_end` (includes Cartesia word timestamps when available), `pong`, `error`.
- **Server → Client (Binary):** Tag byte `0x01` followed by raw `pcm_s16le` mono `44100 Hz` samples.

Error codes defined in `packages/shared/src/protocol.js`: `BAD_REQUEST`, `INVALID_AUDIO`, `AUDIO_TOO_LARGE`, `AUDIO_TOO_LONG`, `EMPTY_TRANSCRIPT`, `BUSY`, `RATE_LIMITED`, `ORIGIN_DENIED`, `UNAUTHORIZED`, `VOICE_CLONE_DISABLED`, `CONSENT_REQUIRED`, `STT_FAILED`, `LLM_FAILED`, `TTS_FAILED`, `CANCELLED`, `INTERNAL_ERROR`.

---

## Security & Reliability

- **Human verification & WebSocket auth:** Cloudflare Turnstile verified server-side against `challenges.cloudflare.com/turnstile/v0/siteverify` (with production hostname check) issuing 120 s HMAC-SHA256 tickets verified via `crypto.timingSafeEqual`.
- **Strict origin & header hardening:** Exact HTTP/WS `Origin` allowlists (trailing slashes stripped), `helmet`, and Vercel security headers (`HSTS`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy: microphone=(self)`).
- **Rate limits & isolation:** Per-IP WebSocket cap (`MAX_WS_PER_IP`), sliding-window job limits (per minute and per hour), global concurrency semaphore (`MAX_CONCURRENT_JOBS`), magic-byte audio header sniffing, `ffprobe` duration validation, `execFile` FFmpeg invocations (no shell interpolation) inside isolated temp directories cleaned up in `finally`.
- **Voice-clone boundaries:** Fail-closed `X-Internal-Token` (`hmac.compare_digest`) on Modal XTTS `/health` and `/clone`, explicit client consent modal, server-side `CONSENT_REQUIRED` gate, and voice allowlist validation for Cartesia IDs.
- **Observability & hygiene:** Structured `pino` logs, abort signal propagation on client disconnect/cancel, and zero high/critical production dependency vulnerabilities checked in CI via `npm run audit:prod`.

---

## Local Development

### Prerequisites

- **Node.js** `>= 20` and **npm** `>= 10`
- **FFmpeg** and **ffprobe** available on `PATH`
- **Groq API key** (required for Whisper STT and Director LLM)
- **Cartesia API key** (required for cloud TTS)
- **Python 3.10+** *(optional, only if running or deploying `services/tts-xtts`)*

### Quick start

```bash
git clone https://github.com/ChandanMeher4/Aivora.git
cd Aivora
npm install

cp apps/api/.env.example apps/api/.env
# Set GROQ_API_KEY and CARTESIA_API_KEY in apps/api/.env

# Terminal 1 — API & WebSocket server (http://localhost:8080)
npm run dev:api

# Terminal 2 — Vite dev server (http://localhost:5173)
npm run dev:web
```

In development, Vite automatically proxies `/api` and `/ws` to `http://127.0.0.1:8080`.

### Docker Compose

```bash
# Core API container
docker compose up --build

# API + optional local XTTS voice-clone worker (127.0.0.1:5000)
docker compose --profile voice-clone up --build
```

### Verification commands

```bash
npm run check:api      # Node syntax check across packages/shared and apps/api
npm run lint           # ESLint across apps/web
npm run test           # 22 unit tests (shared, api, web)
npm run build          # Production Vite build
npm run audit:prod     # High/critical audit on production dependencies

python -m py_compile services/tts-xtts/app.py services/tts-xtts/modal_app.py
python -m unittest discover -s services/tts-xtts/tests
```

---

## Environment Variables

### `apps/api` (Backend)

| Variable | Default | Required | Notes |
| :--- | :--- | :--- | :--- |
| `GROQ_API_KEY` | — | Yes (prod) | Whisper STT and Director LLM |
| `GROQ_WHISPER_MODEL` | `whisper-large-v3` | No | Transcription model |
| `LLM_MODEL` | `openai/gpt-oss-120b` | No | Structured emotion/subtext director |
| `LLM_MAX_TOKENS` | `1500` | No | Max completion tokens |
| `LLM_TEMPERATURE` | `0.6` | No | Clamped to `[0, 2]` |
| `CARTESIA_API_KEY` | — | Yes* | Cloud TTS (*unless only XTTS is enabled) |
| `CARTESIA_VOICE_ID` | `a33f7a4c-...` | No | Default voice (Lauren) |
| `CARTESIA_MODEL_ID` | `sonic-latest` | No | Cartesia synthesis model |
| `ALLOWED_ORIGINS` | `localhost:5173` | Yes (prod) | Comma-separated exact origins |
| `TRUST_PROXY` | `0` (`1` on Render) | No | Proxy hops for client IP extraction |
| `TURNSTILE_SECRET_KEY` | — | No | Enables ticket gate when paired with `SESSION_SECRET` |
| `SESSION_SECRET` | — | No | HMAC secret for 120 s WS tickets |
| `ENABLE_VOICE_CLONE` | `false` | No | Enables XTTS toggle when worker passes `/health` |
| `XTTS_SERVICE_URL` | `http://127.0.0.1:5000` | No | Base URL of XTTS worker (no trailing slash) |
| `XTTS_INTERNAL_TOKEN` | — | No | Shared secret sent as `X-Internal-Token` |
| `XTTS_TIMEOUT_MS` | `180000` | No | Synthesis request timeout in ms |
| `MAX_WS_PER_IP` | `5` | No | Concurrent sockets per IP |
| `MAX_CONCURRENT_JOBS` | `8` | No | Global active pipeline semaphore |
| `RATE_LIMIT_JOBS_PER_MIN` | `6` | No | Per-IP sliding window |
| `RATE_LIMIT_JOBS_PER_HOUR` | `40` | No | Per-IP sliding window |

### `apps/web` (Frontend)

| Variable | Default | Notes |
| :--- | :--- | :--- |
| `VITE_API_URL` | `window.location.origin` | Backend HTTPS origin (no trailing slash) |
| `VITE_WS_URL` | Derived from `VITE_API_URL` | WebSocket URL (`wss://<api-host>/ws`) |
| `VITE_AVATAR_URL` | TalkingHead `brunette.glb` | Custom GLB URL (must include ARKit + Oculus visemes) |
| `VITE_TURNSTILE_SITE_KEY` | — | Required when API sets `TURNSTILE_SECRET_KEY` |

### `services/tts-xtts` (Optional Voice-Clone Worker)

| Variable | Default | Notes |
| :--- | :--- | :--- |
| `XTTS_INTERNAL_TOKEN` | — | Required (fail-closed) on `modal_app.py` |
| `COQUI_TOS_AGREED` | `1` (Dockerfile / Modal) | Prevents interactive Coqui license prompt |
| `XTTS_MAX_SPEAKER_SECONDS` | `30` | Trims reference audio via `ffmpeg -t 30` |
| `XTTS_MAX_TEXT_CHARS` | `600` | Max characters synthesized per request |
| `XTTS_MAX_UPLOAD_BYTES` | `10485760` | 10 MiB upload ceiling |
| `XTTS_FORCE_CPU` | `false` | Force CPU mode in standalone `app.py` |

---

## Production Deployment

| Component | Platform | Deployment |
| :--- | :--- | :--- |
| **`apps/web`** | Vercel | Root Directory `apps/web`; config in [apps/web/vercel.json](apps/web/vercel.json). |
| **`apps/api`** | Render | Docker Blueprint via [render.yaml](render.yaml) and [apps/api/Dockerfile](apps/api/Dockerfile); health check at `/api/health`. |
| **`services/tts-xtts`** | Modal | `modal deploy services/tts-xtts/modal_app.py`; see [services/tts-xtts/README.md](services/tts-xtts/README.md). |

### Serverless XTTS v2 on Modal (zero card required)

`services/tts-xtts/modal_app.py` defaults to `cpu=4.0, memory=8192` with `min_containers=0`, `max_containers=1`, and `scaledown_window=120` so it runs on Modal's Starter tier without attaching a payment method. Weights (`tts_models/multilingual/multi-dataset/xtts_v2`, ~1.87 GB) download once on the first request and persist in the `aivora-xtts-cache` Modal Volume.

- For faster synthesis (~2–4 s warm), add a payment method with a spending cap on Modal and change `cpu=4.0, memory=8192` on `XTTSWorker` to `gpu="T4"`.
- In `apps/api/src/services/xttsClient.js`, `/health` uses a `6 s` timeout to handle cold wake-ups of the lightweight CPU gateway, caching healthy responses for `60 s` and retrying failures after `5 s`.
- `render.yaml` sets `ENABLE_VOICE_CLONE: "true"`. Forks deploying without an XTTS worker should override `ENABLE_VOICE_CLONE=false` in Render (or supply their own `XTTS_SERVICE_URL` and `XTTS_INTERNAL_TOKEN`).

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, Vite 8, Tailwind CSS v4, `@met4citizen/talkinghead`, `lucide-react`, Web Audio API |
| **Backend** | Node.js 20+, Express 5, `ws`, `groq-sdk`, `zod`, `helmet`, `express-rate-limit`, `pino`, FFmpeg / `ffprobe` |
| **AI Services** | Groq `whisper-large-v3` (STT), Groq `openai/gpt-oss-120b` (Director), Cartesia `sonic-latest` (TTS + word timestamps), Coqui `xtts_v2` (optional voice cloning) |
| **Infrastructure** | Vercel, Render (Docker), Modal, Cloudflare Turnstile, GitHub Actions CI |

---

## Author

Built by **Chandan Meher** — [github.com/ChandanMeher4/Aivora](https://github.com/ChandanMeher4/Aivora)
