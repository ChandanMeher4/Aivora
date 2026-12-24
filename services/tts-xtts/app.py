import asyncio
import hmac
import logging
import os
import subprocess
import tempfile
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, File, Form, Header, HTTPException, UploadFile
from fastapi.responses import Response

logging.basicConfig(level=os.getenv("LOG_LEVEL", "INFO"))
logger = logging.getLogger("aivora-xtts")

INTERNAL_TOKEN = os.getenv("XTTS_INTERNAL_TOKEN", "")
MAX_UPLOAD_BYTES = int(os.getenv("XTTS_MAX_UPLOAD_BYTES", str(10 * 1024 * 1024)))
MAX_TEXT_CHARS = int(os.getenv("XTTS_MAX_TEXT_CHARS", "600"))
MAX_SPEAKER_SECONDS = float(os.getenv("XTTS_MAX_SPEAKER_SECONDS", "30"))
MODEL_NAME = os.getenv("XTTS_MODEL_NAME", "tts_models/multilingual/multi-dataset/xtts_v2")
FORCE_CPU = os.getenv("XTTS_FORCE_CPU", "false").lower() in ("1", "true", "yes")
ALLOWED_LANGUAGES = {"en", "hi", "es", "fr", "de", "ja"}

state = {
    "model": None,
    "device": "cpu",
    "lock": asyncio.Lock(),
}


def _verify_token(provided: str | None) -> None:
    if not INTERNAL_TOKEN:
        return
    if not provided or not hmac.compare_digest(provided, INTERNAL_TOKEN):
        raise HTTPException(status_code=401, detail="Unauthorized")


def _load_model() -> None:
    try:
        import torch
        from TTS.api import TTS

        device = "cpu" if FORCE_CPU else ("cuda" if torch.cuda.is_available() else "cpu")
        state["device"] = device
        logger.info("Loading XTTS model %s on %s", MODEL_NAME, device)

        try:
            model = TTS(MODEL_NAME).to(device)
        except Exception:
            # Older Coqui XTTS checkpoints require XttsConfig in PyTorch >=2.6 safe globals.
            from TTS.tts.configs.xtts_config import XttsConfig
            from TTS.tts.models.xtts import XttsArgs, XttsAudioConfig
            from TTS.config.shared_configs import BaseDatasetConfig

            with torch.serialization.safe_globals([XttsConfig, XttsAudioConfig, XttsArgs, BaseDatasetConfig]):
                model = TTS(MODEL_NAME).to(device)

        state["model"] = model
        logger.info("XTTS model loaded successfully on %s", device)
    except Exception as exc:
        logger.exception("Failed to load XTTS model: %s", exc)
        state["model"] = None


def _probe_duration(file_path: Path) -> float | None:
    try:
        proc = subprocess.run(
            [
                "ffprobe",
                "-v",
                "error",
                "-show_entries",
                "format=duration",
                "-of",
                "default=noprint_wrappers=1:nokey=1",
                str(file_path),
            ],
            capture_output=True,
            text=True,
            timeout=10,
            check=False,
        )
        if proc.returncode != 0:
            return None
        return float(proc.stdout.strip())
    except Exception:
        return None


def _synthesize_blocking(text: str, language: str, speaker_bytes: bytes) -> bytes:
    with tempfile.TemporaryDirectory(prefix="aivora-xtts-") as tmp:
        tmp_dir = Path(tmp)
        raw_speaker = tmp_dir / "speaker.upload"
        wav_speaker = tmp_dir / "speaker.wav"
        output_wav = tmp_dir / "output.wav"
        output_raw = tmp_dir / "output.raw"

        raw_speaker.write_bytes(speaker_bytes)

        duration = _probe_duration(raw_speaker)
        if duration is not None and duration > MAX_SPEAKER_SECONDS:
            raise HTTPException(
                status_code=400,
                detail=f"Speaker sample exceeds {int(MAX_SPEAKER_SECONDS)}s limit.",
            )

        conv = subprocess.run(
            [
                "ffmpeg",
                "-y",
                "-loglevel",
                "error",
                "-i",
                str(raw_speaker),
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
            timeout=25,
            check=False,
        )
        if conv.returncode != 0:
            raise HTTPException(status_code=400, detail="Could not decode speaker audio.")

        state["model"].tts_to_file(
            text=text,
            speaker_wav=str(wav_speaker),
            language=language,
            file_path=str(output_wav),
        )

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
            timeout=25,
            check=False,
        )
        if pcm.returncode != 0:
            raise HTTPException(status_code=500, detail="Audio output transcoding failed.")

        return output_raw.read_bytes()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    if os.getenv("XTTS_SKIP_LOAD", "false").lower() not in ("1", "true", "yes"):
        await asyncio.to_thread(_load_model)
    yield
    state["model"] = None


app = FastAPI(title="AIvora XTTS Voice Clone Worker", version="2.0.0", lifespan=lifespan)


@app.get("/health")
def health(x_internal_token: str | None = Header(default=None)):
    _verify_token(x_internal_token)
    return {
        "status": "ok" if state["model"] is not None else "degraded",
        "device": state["device"],
        "model_loaded": state["model"] is not None,
    }


@app.post("/clone")
async def clone_voice(
    text: str = Form(...),
    language: str = Form("en"),
    speaker: UploadFile = File(...),
    x_internal_token: str | None = Header(default=None),
):
    _verify_token(x_internal_token)

    if state["model"] is None:
        raise HTTPException(status_code=503, detail="XTTS model is not loaded.")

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

    async with state["lock"]:
        pcm_bytes = await asyncio.to_thread(_synthesize_blocking, clean_text, lang, speaker_bytes)

    return Response(content=pcm_bytes, media_type="application/octet-stream")
