import uuid
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.dependencies import get_current_user
from app.db.session import get_db
from app.models.conversation import Conversation
from app.models.message import Message
from app.services.chat_service import chat_reply

router = APIRouter(prefix="/chat", tags=["chat"])


class ChatRequest(BaseModel):
    text: str
    conversation_id: str | None = None


@router.post("")
async def chat(req: ChatRequest, current_user: dict = Depends(get_current_user),
               db: AsyncSession = Depends(get_db)):
    if not req.text.strip():
        raise HTTPException(status_code=400, detail="Text cannot be empty")
    conv_id, reply = await chat_reply(db, uuid.UUID(current_user["sub"]),
                                      req.conversation_id, req.text)
    return {"conversation_id": str(conv_id), "reply": reply}


@router.get("/conversations")
async def list_conversations(current_user: dict = Depends(get_current_user),
                             db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(Conversation)
        .where(Conversation.user_id == uuid.UUID(current_user["sub"]))
        .order_by(Conversation.updated_at.desc())
    )
    return [{"id": str(c.id), "title": c.title} for c in result.scalars().all()]


@router.get("/conversations/{conversation_id}/messages")
async def get_messages(conversation_id: uuid.UUID, current_user: dict = Depends(get_current_user),
                       db: AsyncSession = Depends(get_db)):
    conv = await db.get(Conversation, conversation_id)
    if not conv or conv.user_id != uuid.UUID(current_user["sub"]):
        raise HTTPException(status_code=404, detail="Conversation not found")
    result = await db.execute(
        select(Message).where(Message.conversation_id == conversation_id)
        .order_by(Message.created_at)
    )
    return [{"role": m.role, "content": m.content} for m in result.scalars().all()]