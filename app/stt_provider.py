# app/stt_provider.py
import os
import io
import json
import requests

def _env_model() -> str:
    # ElevenLabs STT models at time of writing: 'scribe_v1' or 'scribe_v1_experimental'
    return os.getenv("STT_MODEL", "scribe_v1")

def _env_lang() -> str:
    # "" => let the API auto-detect
    return os.getenv("STT_LANGUAGE", "")

class ElevenLabsSTTProvider:
    """
    Batch STT using ElevenLabs.
    Tries SDK if available; otherwise HTTPS fallback (works everywhere).
    """
    def __init__(self, api_key: str):
        self.api_key = api_key
        try:
            from elevenlabs.client import ElevenLabs
            self._sdk_client = ElevenLabs(api_key=self.api_key)
        except Exception:
            self._sdk_client = None

    def transcribe(self, audio_bytes: bytes, *, language: str = "", model: str = "") -> str:
        language = language or _env_lang()
        model = model or _env_model()

        # --- SDK path (if your installed SDK exposes STT) ---
        if self._sdk_client and hasattr(self._sdk_client, "speech_to_text"):
            stt = getattr(self._sdk_client, "speech_to_text")
            try:
                bio = io.BytesIO(audio_bytes)
                bio.name = "audio.wav"
                out = stt.convert(file=bio, model_id=model, language=language or None)
                if isinstance(out, dict):
                    return out.get("text", "") or out.get("transcript", "")
                return str(out)
            except Exception:
                # fall through to HTTPS
                pass

        # --- HTTPS fallback ---
        url = "https://api.elevenlabs.io/v1/speech-to-text"  # adjust if your account uses a different path
        headers = {"xi-api-key": self.api_key}
        files = {"file": ("audio.wav", audio_bytes, "audio/wav")}
        data = {"model_id": model}
        if language:
            data["language"] = language

        resp = requests.post(url, headers=headers, files=files, data=data, timeout=90)

        # Friendly auto-retry if model was misconfigured
        if resp.status_code == 400:
            try:
                j = resp.json()
                code = j.get("detail", {}).get("status")
                if code == "invalid_model_id" and model != "scribe_v1":
                    data["model_id"] = "scribe_v1"
                    resp = requests.post(url, headers=headers, files=files, data=data, timeout=90)
            except Exception:
                pass

        if resp.status_code != 200:
            raise RuntimeError(f"STT HTTP {resp.status_code}: {resp.text}")

        payload = resp.json()
        return payload.get("text") or payload.get("transcript") or json.dumps(payload)

def get_stt_provider():
    api_key = os.getenv("ELEVENLABS_API_KEY")
    if not api_key:
        raise RuntimeError("ELEVENLABS_API_KEY is missing")
    return ElevenLabsSTTProvider(api_key)
