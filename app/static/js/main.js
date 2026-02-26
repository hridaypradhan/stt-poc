// app/static/js/main.js

const recBtn = document.getElementById('recBtn');
const stopBtn = document.getElementById('stopBtn');
const fileInput = document.getElementById('fileInput');

const statusText = document.getElementById('statusText');
const spinner = document.getElementById('spinner');
const transcriptEl = document.getElementById('transcript');
const livePill = document.getElementById('livePill');

let audioCtx = null;
let mediaStream = null;
let processor = null;
let recording = false;
let wavWriter = null;

// ---------- UI helpers ----------
function setStatus(text, busy = false) {
  statusText.textContent = text;
  spinner.classList.toggle('show', !!busy);
}
function setLive(active) {
  livePill.classList.toggle('live', !!active);
  livePill.lastChild.textContent = active ? ' live' : ' idle';
}
function appendTranscript(t) {
  transcriptEl.textContent = (transcriptEl.textContent ? transcriptEl.textContent + '\n' : '') + t;
}

// ---------- WAV Writer (PCM16 mono, dynamic sampleRate) ----------
function createWavWriter(sampleRate) {
  let chunks = [];
  let totalBytes = 0;

  function floatTo16PCM(float32Array) {
    const out = new Int16Array(float32Array.length);
    for (let i = 0; i < float32Array.length; i++) {
      let s = Math.max(-1, Math.min(1, float32Array[i]));
      out[i] = s < 0 ? s * 0x8000 : s * 0x7FFF;
    }
    return out;
  }

  function writeChunk(ab) {
    chunks.push(ab);
    totalBytes += ab.byteLength;
  }

  function wavHeader(dataBytes) {
    const header = new ArrayBuffer(44);
    const view = new DataView(header);
    const channels = 1;
    const bitsPerSample = 16;
    const byteRate = sampleRate * channels * (bitsPerSample / 8);
    const blockAlign = channels * (bitsPerSample / 8);

    let p = 0;
    function wStr(s) { for (let i = 0; i < s.length; i++) view.setUint8(p++, s.charCodeAt(i)); }
    function w32(v) { view.setUint32(p, v, true); p += 4; }
    function w16(v) { view.setUint16(p, v, true); p += 2; }

    wStr('RIFF');
    w32(36 + dataBytes);
    wStr('WAVE');
    wStr('fmt ');
    w32(16);      // PCM fmt chunk size
    w16(1);       // PCM
    w16(channels);
    w32(sampleRate);
    w32(byteRate);
    w16(blockAlign);
    w16(bitsPerSample);
    wStr('data');
    w32(dataBytes);

    return header;
  }

  return {
    pushFloat32(frameFloat32) {
      const pcm16 = floatTo16PCM(frameFloat32);
      writeChunk(pcm16.buffer);
    },
    finalizeBlob() {
      const header = wavHeader(totalBytes);
      return new Blob([header, ...chunks], { type: 'audio/wav' });
    }
  };
}

// ---------- Recording flow (batch-only) ----------
recBtn.addEventListener('click', async () => {
  if (recording) return;
  try {
    setStatus('Requesting microphone…', true);
    mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });

    // Create context. Some browsers ignore explicit sampleRate; we will read the actual value.
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const actualRate = audioCtx.sampleRate; // often 48000 on Windows
    wavWriter = createWavWriter(actualRate);

    const source = audioCtx.createMediaStreamSource(mediaStream);
    const BUFFER = 4096;
    processor = audioCtx.createScriptProcessor(BUFFER, 1, 1);
    source.connect(processor);
    // Do NOT connect to destination to avoid echo
    processor.connect(audioCtx.destination);

    processor.onaudioprocess = (e) => {
      if (!recording) return;
      const input = e.inputBuffer.getChannelData(0); // Float32
      wavWriter.pushFloat32(input);
    };

    recording = true;
    recBtn.disabled = true;
    stopBtn.disabled = false;
    setLive(true);
    setStatus('🎙️ Recording…');
  } catch (err) {
    setStatus('Microphone error: ' + err.message, false);
  }
});

stopBtn.addEventListener('click', async () => {
  if (!recording) return;

  // stop capture first
  recording = false;
  stopBtn.disabled = true;
  recBtn.disabled = false;
  setLive(false);

  try {
    processor && processor.disconnect();
    processor = null;
  } catch {}
  try {
    mediaStream && mediaStream.getTracks().forEach(t => t.stop());
    mediaStream = null;
  } catch {}
  try {
    audioCtx && (await audioCtx.close());
    audioCtx = null;
  } catch {}

  // Build WAV and send ONE batch request
  const wavBlob = wavWriter.finalizeBlob();
  setStatus(`⏳ Transcribing… (${Math.round(wavBlob.size / 1024)} KB)`, true);

  try {
    const fd = new FormData();
    fd.append('audio', wavBlob, 'mic.wav');

    const r = await fetch('/api/stt/transcribe', { method: 'POST', body: fd });
    const j = await r.json();

    if (!r.ok) {
      setStatus('Error', false);
      appendTranscript(`❗ ${j.error || 'Transcription failed.'}`);
      return;
    }

    setStatus('Done', false);
    if (j.text) {
      appendTranscript('📝 ' + j.text);
    } else {
      appendTranscript('❗ No text returned.');
    }
  } catch (err) {
    setStatus('Network error', false);
    appendTranscript('❗ ' + err.message);
  }
});

// ---------- File upload -> batch ----------
fileInput.addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;

  setStatus(`⏳ Uploading ${file.name}…`, true);
  try {
    const fd = new FormData();
    fd.append('audio', file, file.name);
    const r = await fetch('/api/stt/transcribe', { method: 'POST', body: fd });
    const j = await r.json();

    if (!r.ok) {
      setStatus('Error', false);
      appendTranscript(`❗ ${j.error || 'Transcription failed.'}`);
      return;
    }

    setStatus('Done', false);
    if (j.text) {
      appendTranscript('📝 ' + j.text);
    } else {
      appendTranscript('❗ No text returned.');
    }
  } catch (err) {
    setStatus('Network error', false);
    appendTranscript('❗ ' + err.message);
  } finally {
    fileInput.value = '';
  }
});

// Initial UI
setStatus('Ready');
setLive(false);
