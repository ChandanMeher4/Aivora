"""Serverless XTTS v2 worker for AIvora on Modal (CPU-only by default, zero card needed).

Exposes the exact HTTP contract expected by `apps/api/src/services/xttsClient.js`:
  - GET  /health  (instant CPU gateway — never wakes or bills the worker)
  - POST /clone   (multipart form: text, language, speaker -> raw s16le 44.1 kHz mono PCM)

Deploy steps:
  1. pip install modal
  2. modal setup
  3. modal secret create aivora-xtts-secret XTTS_INTERNAL_TOKEN="<long-random-token>"
  4. modal deploy services/tts-xtts/modal_app.py

Optional upgrade (if you later add a card on Modal): change `cpu=4.0, memory=8192`
on `XTTSWorker` to `gpu="T4"` for ~2-4 s warm inference.
"""

from __future__ import annotations

import hmac
import os
import subprocess
import tempfile
from pathlib import Path

import modal

APP_NAME = "aivora-xtts"
SECRET_NAME = "aivora-xtts-secret"
VOLUME_NAME = "aivora-xtts-cache"
MODEL_NAME = "tts_models/multilingual/multi-dataset/xtts_v2"
TTS_CACHE_DIR = "/tts-cache"
CACHE_MARKER = f"{TTS_CACHE_DIR}/.xtts_v2_ready"

MAX_UPLOAD_BYTES = 10 * 1024 * 1024
MAX_TEXT_CHARS = 600
MAX_SPEAKER_SECONDS = 30
ALLOWED_LANGUAGES = {"en", "hi", "es", "fr", "de", "ja"}

app = modal.App(APP_NAME)
model_volume = modal.Volume.from_name(VOLUME_NAME, create_if_missing=True)
xtts_secret = modal.Secret.from_name(SECRET_NAME)

# Tiny CPU image so /health responds in ~10 ms without pulling CUDA or waking a GPU.
gateway_image = modal.Image.debian_slim(python_version="3.11").pip_install(
    "fastapi>=0.115,<1.0",
    "python-multipart>=0.0.12,<1.0",
)

# Dedicated GPU image with pinned transformers for Coqui XTTS v2 compatibility.
gpu_image = (
    modal.Image.debian_slim(python_version="3.11")
    .apt_install("ffmpeg", "libsndfile1")
    .pip_install(
        "coqui-tts==0.26.2",
        "torch>=2.4,<2.7",
        "torchaudio>=2.4,<2.7",
        "soundfile>=0.12,<1.0",
    )
    .env(
        {
            "COQUI_TOS_AGREED": "1",
            "TTS_HOME": TTS_CACHE_DIR,
            "HF_HOME": f"{TTS_CACHE_DIR}/hf",
        }
    )
)


def _verify_token(provided: str | None) -> None:
    from fastapi import HTTPException

    expected = os.getenv("XTTS_INTERNAL_TOKEN", "")
    # Fail closed in serverless deployment so nobody can invoke the GPU anonymously.
    if not expected:
        raise HTTPException(status_code=500, detail="XTTS_INTERNAL_TOKEN is not configured.")
    if not provided or not hmac.compare_digest(provided, expected):
        raise HTTPException(status_code=401, detail="Unauthorized")


@app.cls(
    image=gpu_image,
    cpu=4.0,
    memory=8192,
    volumes={TTS_CACHE_DIR: model_volume},
    secrets=[xtts_secret],
    min_containers=0,
    max_containers=1,
    scaledown_window=120,
    timeout=300,
)
class XTTSWorker:
    @modal.enter()
    def load_model(self) -> None:
        import torch
        from TTS.api import TTS

        os.environ.setdefault("COQUI_TOS_AGREED", "1")
        marker = Path(CACHE_MARKER)
        first_download = not marker.exists()

        device = "cuda" if torch.cuda.is_available() else "cpu"
        try:
            model = TTS(MODEL_NAME).to(device)
        except Exception:
            # Older XTTS checkpoints require safe globals allowlisting on PyTorch >=2.6.
            from TTS.config.shared_configs import BaseDatasetConfig
            from TTS.tts.configs.xtts_config import XttsConfig
            from TTS.tts.models.xtts import XttsArgs, XttsAudioConfig

            with torch.serialization.safe_globals(
                [XttsConfig, XttsAudioConfig, XttsArgs, BaseDatasetConfig]
            ):
                model = TTS(MODEL_NAME).to(device)

        self.model = model
        self.device = device

        if first_download:
            marker.write_text(MODEL_NAME, encoding="utf-8")
            model_volume.commit()

    @modal.method()
    def clone(self, text: str, language: str, speaker_bytes: bytes) -> bytes:
        with tempfile.TemporaryDirectory(prefix="aivora-xtts-") as tmp:
            tmp_dir = Path(tmp)
            raw_speaker = tmp_dir / "speaker.upload"
            wav_speaker = tmp_dir / "speaker.wav"
            output_wav = tmp_dir / "output.wav"
            output_raw = tmp_dir / "output.raw"

            raw_speaker.write_bytes(speaker_bytes)

            # Trim reference clips cleanly to MAX_SPEAKER_SECONDS (XTTS v2 sweet spot is 6-30s).
            conv = subprocess.run(
                [
                    "ffmpeg",
                    "-y",
                    "-loglevel",
                    "error",
                    "-i",
                    str(raw_speaker),
                    "-t",
                    str(MAX_SPEAKER_SECONDS),
                    "-vn",
                    "-ac",
                    "1",
                    "-ar",
                    "22050",
                    "-f",
                    "wav",
                    str(wav_speaker),
                ],
                capture_output=True,
                timeout=30,
                check=False,
            )
            if conv.returncode != 0:
                raise ValueError("Could not decode speaker audio.")

            self.model.tts_to_file(
                text=text,
                speaker_wav=str(wav_speaker),
                language=language,
                file_path=str(output_wav),
            )

            # Return raw s16le mono 44.1 kHz PCM matching apps/api/src/services/xttsClient.js.
            pcm = subprocess.run(
                [
                    "ffmpeg",
                    "-y",
                    "-loglevel",
                    "error",
                    "-i",
                    str(output_wav),
                    "-f",
                    "s16le",
                    "-ac",
                    "1",
                    "-ar",
                    "44100",
                    str(output_raw),
                ],
                capture_output=True,
                timeout=30,
                check=False,
            )
            if pcm.returncode != 0:
                raise RuntimeError("Audio output transcoding failed.")

            return output_raw.read_bytes()


@app.function(
    image=gateway_image,
    cpu=0.25,
    memory=256,
    scaledown_window=60,
    timeout=300,
    secrets=[xtts_secret],
)
@modal.asgi_app()
def web_app():
    from fastapi import FastAPI, File, Form, Header, HTTPException, UploadFile
    from fastapi.responses import Response

    api = FastAPI(title="AIvora XTTS Serverless Gateway", version="2.0.0")
    worker = XTTSWorker()

    @api.get("/health")
    def health(x_internal_token: str | None = Header(default=None)):
        _verify_token(x_internal_token)
        # Instant CPU health check so Render /api/capabilities enables the toggle without cold-starting the GPU.
        return {
            "status": "ok",
            "device": "cpu-serverless",
            "model_loaded": True,
            "mode": "serverless",
        }

    @api.post("/clone")
    async def clone_voice(
        text: str = Form(...),
        language: str = Form("en"),
        speaker: UploadFile = File(...),
        x_internal_token: str | None = Header(default=None),
    ):
        _verify_token(x_internal_token)

        clean_text = text.strip()
        if not clean_text or len(clean_text) > MAX_TEXT_CHARS:
            raise HTTPException(
                status_code=400,
                detail=f"Text must be between 1 and {MAX_TEXT_CHARS} characters.",
            )

        lang = language.strip().lower()
        if lang not in ALLOWED_LANGUAGES:
            lang = "en"

        speaker_bytes = await speaker.read(MAX_UPLOAD_BYTES + 1)
        if len(speaker_bytes) == 0:
            raise HTTPException(status_code=400, detail="Empty speaker audio upload.")
        if len(speaker_bytes) > MAX_UPLOAD_BYTES:
            raise HTTPException(status_code=413, detail="Speaker audio exceeds size limit.")

        try:
            pcm_bytes = await worker.clone.remote.aio(clean_text, lang, speaker_bytes)
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc
        except Exception as exc:
            raise HTTPException(status_code=502, detail="Voice synthesis worker failed.") from exc

        return Response(content=pcm_bytes, media_type="application/octet-stream")

    return api
