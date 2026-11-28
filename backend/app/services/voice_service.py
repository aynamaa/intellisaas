from faster_whisper import WhisperModel
from piper import PiperVoice
import wave
import io

# These stay empty until load_voice_models() runs once at startup.
# Same idea as your test scripts, but loaded ONCE and reused across every request.
whisper_model: WhisperModel | None = None
piper_voice: PiperVoice | None = None


def load_voice_models():
    """Called once when FastAPI starts up."""
    global whisper_model, piper_voice

    print("Loading Whisper model...")
    whisper_model = WhisperModel("tiny", device="cpu", compute_type="int8")

    print("Loading Piper voice...")
    piper_voice = PiperVoice.load("piper_voices/en_US-lessac-medium.onnx")

    print("Voice models loaded.")


def transcribe_audio(file_path: str) -> str:
    """Takes a path to an audio file, returns the transcribed text."""
    segments, info = whisper_model.transcribe(file_path)
    text = " ".join(segment.text.strip() for segment in segments)
    return text


def synthesize_speech(text: str) -> bytes:
    """Takes text, returns raw WAV audio bytes (in memory, no file saved to disk)."""
    buffer = io.BytesIO()
    with wave.open(buffer, "wb") as wav_file:
        piper_voice.synthesize_wav(text, wav_file)
    return buffer.getvalue()
