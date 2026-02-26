# Speech-to-Text (STT) Proof of Concept

A Flask-based web application that provides real-time and batch Speech-to-Text transcription using the ElevenLabs API.

## Features

- **Real-time Audio Recording**: Record audio directly from your browser microphone
- **File Upload**: Upload WAV audio files for transcription
- **ElevenLabs Integration**: Uses ElevenLabs' advanced STT API for accurate transcription
- **WebSocket Support**: Real-time updates using Flask-SocketIO
- **Batch & SDK Support**: Attempts to use ElevenLabs SDK first, falls back to HTTPS API
- **Multiple Language Support**: Configure target language or enable auto-detection
- **Responsive UI**: Modern, dark-theme web interface

## Prerequisites

- Python 3.8+
- ElevenLabs account with API key
- Modern web browser (Chrome, Firefox, Safari, Edge)

## Installation

1. **Clone or download the repository**

   ```bash
   cd STT_PoC
   ```

2. **Create a virtual environment**

   ```bash
   python -m venv venv
   # On Windows:
   .\venv\Scripts\activate
   # On macOS/Linux:
   source venv/bin/activate
   ```

3. **Install dependencies**

   ```bash
   pip install -r requirements.txt
   ```

4. **Configure environment variables**
   ```bash
   cp .env.example .env
   ```
   Edit `.env` and add your ElevenLabs API key:
   ```env
   ELEVENLABS_API_KEY=your_api_key_here
   SECRET_KEY=your_flask_secret_key
   STT_MODEL=scribe_v1
   STT_LANGUAGE=
   ```

## Usage

1. **Start the application**

   ```bash
   python run.py
   ```

2. **Open in browser**
   Navigate to `http://localhost:5000` in your web browser

3. **Transcribe audio** using one of two methods:
   - **Real-time Recording**: Click the microphone icon to start recording, then submit
   - **File Upload**: Upload a WAV file to transcribe

## Configuration

### Environment Variables

Place these in your `.env` file:

| Variable             | Description                         | Default        |
| -------------------- | ----------------------------------- | -------------- |
| `ELEVENLABS_API_KEY` | Your ElevenLabs API key (required)  | —              |
| `SECRET_KEY`         | Flask session secret key            | `"dev-secret"` |
| `STT_MODEL`          | ElevenLabs STT model to use         | `"scribe_v1"`  |
| `STT_LANGUAGE`       | Language code (empty = auto-detect) | `""`           |

### Audio Upload Limits

- Maximum file size: **25 MB** (configurable in `app/__init__.py`)
- Supported format: **WAV PCM16** (mono/stereo)

## API Endpoints

### POST `/api/stt/transcribe`

Transcribe audio content.

**Request:**

- Content-Type: `multipart/form-data` (with `audio` field) or `audio/wav`
- Body: Audio data (WAV format, PCM16)

**Response:**

```json
{
  "text": "Transcribed text here"
}
```

**Error Response:**

```json
{
  "error": "error_code_or_message"
}
```

## Frontend

The web application is located at `/` and provides:

- **Record Button**: Start/stop microphone recording
- **Upload Button**: Select and upload audio files
- **Status Display**: Real-time processing status
- **Transcript Output**: Display transcribed text

## Development

### Adding New STT Providers

To add a different STT provider:

1. Create a new provider class in `app/stt_provider.py` (similar to `ElevenLabsSTTProvider`)
2. Implement the `transcribe(self, audio_bytes: bytes) -> str` method
3. Update `get_stt_provider()` to return your provider based on environment configuration

### Environment-Based Debugging

Enable Flask debug mode:

```bash
export FLASK_ENV=development
export FLASK_DEBUG=1
python run.py
```

## Dependencies

- **flask**: Web framework
- **flask-socketio**: WebSocket support for real-time updates
- **python-dotenv**: Environment variable management
- **requests**: HTTP client for API calls
- **elevenlabs**: ElevenLabs SDK (optional, with HTTPS fallback)
- **av**, **soundfile**: Audio processing utilities

## Troubleshooting

### Missing ELEVENLABS_API_KEY

Ensure your `.env` file exists and contains:

```env
ELEVENLABS_API_KEY=your_actual_key
```

### STT provider not initialized

Check the server logs for the specific error message. Verify your API key is valid and your ElevenLabs account is active.

### Audio not recording

- Ensure browser has microphone permissions
- Check console for WebRTC/audio errors
- Try with file upload instead

### Invalid model ID error

The configured `STT_MODEL` doesn't exist. Valid models include:

- `scribe_v1` (recommended)
- `scribe_v1_experimental`

## Security Considerations

- **Never commit `.env` file** – It contains sensitive API keys
- Use `.env.example` to document required variables
- Rotate API keys regularly
- Set a strong `SECRET_KEY` in production (not "dev-secret")
- Validate and sanitize all user inputs
- Monitor API usage to detect unauthorized access

## Disclaimer

**AI-Generated Code Notice**: Portions of this project, including but not limited to the code structure, API implementations, and documentation, were generated with the assistance of AI tools. While the generated code has been reviewed and integrated into this project, users should:

- Test thoroughly before deploying to production
- Review the generated code for security and performance implications
- Maintain appropriate error handling and validation
- Keep sensitive information (API keys) out of version control
- Verify compliance with ElevenLabs' terms of service

This disclaimer does not diminish the functionality or effectiveness of the code, but acknowledges the role of AI assistance in its creation.

## Support

For issues or questions, contact the development team or refer to the [ElevenLabs Documentation](https://elevenlabs.io/docs).
