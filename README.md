<div align="center">
  <img src="apps/web/public/og-image.png" alt="AIvora — The art of what is left unsaid." width="100%" />
</div>

# AIvora

**The art of what is left unsaid.** A single-turn editorial voice-direction studio that listens to a spoken line, detects emotion and hidden subtext using acoustic prosody hints, rewrites the *same* line with dramatic vocal direction, and performs it back with expressive speech synthesis and a lip-synced 3D avatar.

**[Open Live Studio →](https://aivora-one-psi.vercel.app)** · **[Try Hidden Subtext Demo →](https://aivora-one-psi.vercel.app/demo/hidden-subtext)**

> AIvora is **not** a chatbot. It never replies as a character — it directs and re-performs your own words.

---

## Highlights

- **Editorial Cinema Workspace** — Warm ivory (`#F4F0E8`), paper (`#FBF9F5`), espresso ink (`#28241F`), and muted terracotta (`#A96049`) framing a single deep charcoal (`#191817`) performance stage with `Newsreader`, `DM Sans`, and `IBM Plex Mono`.
- **Single-Call Emotion & Subtext Director** — Combines transcript phrasing with browser-measured acoustic prosody (RMS energy, variance, silence ratio) via Groq Whisper Large v3 + structured LLM (`openai/gpt-oss-120b`) validated by **Zod**.
- **Directed Script & Visual Diff** — Side-by-side original vs. directed script with inline terracotta `[stage directions]`, pacing changes, emphasis highlights, **Compare changes** diff mode, and synchronized spoken-word highlighting.
- **6 Curated Cartesia Voices & 7 Languages** — Choose **Lauren**, **Marian**, **Tessa**, **Wendy**, **Leo**, or **Marcus** (`sonic-latest`, binary `pcm_s16le` 44.1 kHz streaming + exact word timestamps) across Auto-Detect, English, Hindi, Spanish, French, German, and Japanese.
- **3D Avatar & Acoustic Aperture** — Lazy-loaded `@met4citizen/talkinghead` 3D avatar with moods, gestures, and timestamp-driven lip-sync, paired with a VAD-driven **Acoustic Aperture** 2D instrument fallback.
- **Real Sample Waveforms & Session Reel** — Custom seekable waveforms for both original and synthesized audio, live 18-bar mic VU meter, drag-and-drop uploads (≤10 MiB / 60s), in-session take history (`Take 01`, `Take 02`, ...), keyboard shortcuts (`Space`, `R`, `Esc`), and WAV / JSON exports.
- **Zero-Cost Pre-Rendered Demos** — Three pre-rendered Cartesia MP3 samples (`Hidden Subtext`, `Quiet Breakthrough`, `Last Goodbye`) with real waveforms and exact word timestamps bundled right into `apps/web/public/demos/`.
- **Production Hardening** — Cloudflare Turnstile → HMAC-signed WebSocket tickets, `helmet`, strict HTTP/WS `Origin` allowlists, per-IP rate limits, global concurrency semaphore, magic-byte + `ffprobe` validation, `execFile` FFmpeg in isolated temp dirs, redacted `pino` logs, and optional consent-gated **XTTS v2** GPU voice cloning.

---

## Architecture

```text
aivora/
├── packages/shared/        # Single source of truth: WS protocol, binary framing, Zod schemas, emotions, voices
├── apps/
│   ├── web/                # React 19 + Vite 8 + Tailwind v4 + TalkingHead 3D (deployed on Vercel)
│   └── api/                # Node.js + Express 5 + WebSocket orchestrator (Docker on Render)
├── services/
│   └── tts-xtts/           # Optional FastAPI/Uvicorn XTTS v2 voice-clone worker (GPU-ready Dockerfile)
├── experiments/
│   └── animation/          # Archived standalone VAD++ Python/Three.js prototype
├── .github/workflows/      # CI: syntax check, lint, unit tests, build, prod npm audit
├── render.yaml             # Render Blueprint for apps/api
└── docker-compose.yml      # Local container orchestration
```

---

## Local Development

### Prerequisites
- **Node.js ≥ 20** (npm ≥ 10)
- **FFmpeg** (including `ffprobe`) on `PATH`
- **Groq API Key** (required) & **Cartesia API Key** (cloud TTS)
- **Python 3.10** *(optional, only for local XTTS v2 voice cloning)*

```bash
# 1. Install workspace dependencies
npm install

# 2. Configure API environment
cp apps/api/.env.example apps/api/.env
# Add GROQ_API_KEY and CARTESIA_API_KEY

# 3. Start backend API & WebSocket server (http://localhost:8080)
npm run dev:api

# 4. In a second terminal, start frontend (http://localhost:5173)
npm run dev:web
```

> Vite proxies `/api` and `/ws` to `http://127.0.0.1:8080` automatically during local dev.

### Verification Commands

```bash
npm run check:api      # Syntax-check packages/shared and apps/api
npm run lint           # ESLint (0 errors / 0 warnings)
npm run test           # 22 unit tests across shared, api, and web
npm run build          # Production Vite build
npm run audit:prod     # Security audit on production dependencies
```

---

## Public Deployment

| Service | Host | Config | Key Env Vars |
| :--- | :--- | :--- | :--- |
| **`apps/web`** | Vercel | [apps/web/vercel.json](apps/web/vercel.json) (Root: `apps/web`) | `VITE_API_URL`, `VITE_WS_URL`, `VITE_TURNSTILE_SITE_KEY` |
| **`apps/api`** | Render | [render.yaml](render.yaml) + [apps/api/Dockerfile](apps/api/Dockerfile) | `ALLOWED_ORIGINS`, `GROQ_API_KEY`, `CARTESIA_API_KEY`, `TURNSTILE_SECRET_KEY`, `SESSION_SECRET`, `TRUST_PROXY=1` |
| **`services/tts-xtts`** *(optional)* | Modal / RunPod | [services/tts-xtts/Dockerfile](services/tts-xtts/Dockerfile) | `XTTS_INTERNAL_TOKEN` (set matching value + `ENABLE_VOICE_CLONE=true` + `XTTS_SERVICE_URL` on `apps/api`) |

---

## License

Built by **Chandan Meher**.
