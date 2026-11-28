from fastapi import APIRouter, UploadFile, File, Depends, HTTPException, Response
from fastapi.concurrency import run_in_threadpool
from app.api.dependencies import get_current_user
from app.services.voice_service import transcribe_audio, synthesize_speech
from app.services.ai_service import voice_reply
from pydantic import BaseModel
import shutil
import os
import uuid
import time

router = APIRouter(prefix="/voice", tags=["voice"])


class SpeakRequest(BaseModel):
    text: str


@router.post("/transcribe")
async def transcribe(
    file: UploadFile = File(...),
    current_user: dict = Depends(get_current_user)
):
    temp_filename = f"temp_{uuid.uuid4()}.wav"
    with open(temp_filename, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    try:
        text = transcribe_audio(temp_filename)
    finally:
        if os.path.exists(temp_filename):
            os.remove(temp_filename)

    return {"text": text}


@router.post("/speak")
async def speak(
    request: SpeakRequest,
    current_user: dict = Depends(get_current_user)
):
    if not request.text.strip():
        raise HTTPException(status_code=400, detail="Text cannot be empty")

    audio_bytes = synthesize_speech(request.text)

    return Response(content=audio_bytes, media_type="audio/wav")


@router.post("/chat")
async def voice_chat(
    file: UploadFile = File(...),
    current_user: dict = Depends(get_current_user)
):
    temp_filename = f"temp_{uuid.uuid4()}.wav"
    with open(temp_filename, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    t0 = time.perf_counter()
    try:
        question = await run_in_threadpool(transcribe_audio, temp_filename)
    finally:
        if os.path.exists(temp_filename):
            os.remove(temp_filename)
    t1 = time.perf_counter()

    if not question.strip():
        raise HTTPException(status_code=400, detail="No speech detected")

    answer = await run_in_threadpool(voice_reply, question)
    t2 = time.perf_counter()

    audio_bytes = await run_in_threadpool(synthesize_speech, answer)
    t3 = time.perf_counter()

    timing = f"whisper={t1-t0:.1f}s ollama={t2-t1:.1f}s piper={t3-t2:.1f}s"
    print("TIMING", timing)

    return Response(
        content=audio_bytes,
        media_type="audio/wav",
        headers={"X-Timing": timing},
    )