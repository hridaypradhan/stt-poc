# app/stt_api.py
import io
from flask import Blueprint, request, jsonify
from .stt_provider import get_stt_provider

stt_bp = Blueprint("stt_api", __name__, url_prefix="/api/stt")

# init provider once per process
try:
    provider = get_stt_provider()
    provider_error = None
except Exception as e:
    provider = None
    provider_error = str(e)

@stt_bp.post("/transcribe")
def transcribe_file():
    """
    Accepts multipart/form-data with field 'audio' (WAV PCM16).
    Also supports raw body (Content-Type: audio/wav).
    """
    if provider is None:
        return jsonify({"error": f"STT provider not initialized: {provider_error}"}), 500

    audio_bytes = b""

    if "audio" in request.files:
        f = request.files["audio"]
        audio_bytes = f.read()
    elif request.data:
        audio_bytes = request.data

    if not audio_bytes or len(audio_bytes) < 128:
        return jsonify({"error": "empty_or_too_small"}), 400

    try:
        text = provider.transcribe(audio_bytes)
        return jsonify({"text": text})
    except Exception as e:
        return jsonify({"error": str(e)}), 400
