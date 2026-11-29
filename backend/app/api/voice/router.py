from fastapi import APIRouter, UploadFile, File, Form, Depends, HTTPException, Response
from fastapi.concurrency import run_in_threadpool
from app.api.dependencies import get_current_user
from app.services.voice_service import transcribe_audio, synthesize_speech
from app.services.ai_service import voice_reply
from pydantic import BaseModel
import shutil
import os
import uuid
import time
from urllib.parse import quote
from sqlalchemy.ext.asyncio import AsyncSession
from app.db.session import get_db
from app.services.chat_service import chat_reply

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
    conversation_id: str | None = Form(None),
    current_user: dict = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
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

    conv_id, answer = await chat_reply(
        db, uuid.UUID(current_user["sub"]), conversation_id, question, voice=True
    )
    t2 = time.perf_counter()

    audio_bytes = await run_in_threadpool(synthesize_speech, answer)
    t3 = time.perf_counter()

    timing = f"whisper={t1-t0:.1f}s ollama={t2-t1:.1f}s piper={t3-t2:.1f}s"
    print("TIMING", timing)

    return Response(
        content=audio_bytes,
        media_type="audio/wav",
        headers={
            "X-Timing": timing,
            "X-Conversation-Id": str(conv_id),
            "X-Transcript": quote(question),
            "X-Reply": quote(answer),
        },
    )