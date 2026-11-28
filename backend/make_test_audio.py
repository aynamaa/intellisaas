import pyttsx3

engine = pyttsx3.init()
engine.save_to_file("Hello, this is a test of the speech recognition system.", "test_audio.wav")
engine.runAndWait()

print("Done! test_audio.wav has been created.")