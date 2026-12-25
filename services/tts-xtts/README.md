# AIvora XTTS v2 Voice Cloning Worker

Optional zero-shot voice cloning backend implementing the HTTP contract used by `apps/api/src/services/xttsClient.js`:

- `GET /health` → `{ "status": "ok", "model_loaded": true, "device": "..." }`
- `POST /clone` → multipart form (`text`, `language`, `speaker`) returning raw `s16le` mono `44100 Hz` PCM bytes.

Both endpoints accept `X-Internal-Token`. On Modal (`modal_app.py`), auth **fails closed** (missing or wrong token → `401` / `500`) so nobody can invoke your GPU credits anonymously.

---

## Deploy Free on Modal (Zero Card Needed)

Modal's Starter tier lets you run **CPU-only serverless containers (`cpu=4.0, memory=8192`)** with **no credit card required** (`min_containers=0`, `max_containers=1`, scales to 0 after 2 minutes idle). If you later add a card on Modal (\$30/mo free credit), switch `XTTSWorker` to `gpu="T4"` for ~2–4 s warm inference.

- **`/health`** runs on a tiny CPU gateway (~10 ms response) so checking `/api/capabilities` **never wakes the XTTS worker**.
- **`/clone`** invokes `XTTSWorker` with model weights cached in a persistent Modal Volume (`aivora-xtts-cache`).

### 1. Install Modal CLI & sign in

```powershell
python -m pip install modal
modal setup
```

### 2. Generate a shared internal token & create the Modal secret

```powershell
$token = node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
Write-Host "Save this token for Render XTTS_INTERNAL_TOKEN: $token"
modal secret create aivora-xtts-secret XTTS_INTERNAL_TOKEN=$token
```

### 3. Deploy the worker

```powershell
modal deploy services/tts-xtts/modal_app.py
```

Copy the printed `https://<your-workspace>--aivora-xtts-web-app.modal.run` URL (no trailing slash).

### 4. Wire it into Render (`aivora-api`)

In Render Dashboard → `aivora-api` → **Environment**, set:

| Variable | Value |
| --- | --- |
| `ENABLE_VOICE_CLONE` | `true` |
| `XTTS_SERVICE_URL` | `https://<your-workspace>--aivora-xtts-web-app.modal.run` |
| `XTTS_INTERNAL_TOKEN` | `<exact same token from step 2>` |

Save & redeploy. Visit `https://aivora-api.onrender.com/api/capabilities` and verify `"voiceCloneEnabled": true` and `"voiceCloneAvailable": true`.

In AIvora Studio, the **Cloud Voice / XTTS Clone** toggle will appear automatically in the stage toolbar. The first clone request after idle takes ~20–40 s to warm up the T4 and cache weights (warm requests take ~2–4 s).

---

## Local / Docker / RunPod Alternative

`app.py` and `Dockerfile` run the same API as a standalone container (e.g. local NVIDIA GPU or RunPod). Set `XTTS_INTERNAL_TOKEN` and `COQUI_TOS_AGREED=1` (already set in `Dockerfile`).
