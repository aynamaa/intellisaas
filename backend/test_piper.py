
import wave
from piper import PiperVoice

voice = PiperVoice.load("piper_voices/en_US-lessac-medium.onnx")

with wave.open("piper_output.wav", "wb") as wav_file:
    voice.synthesize_wav("Hello, this is Piper text to speech, sounding much more natural.", wav_file)

print("Done! piper_output.wav has been created.")