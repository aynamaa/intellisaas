import uuid
from fastapi import HTTPException
from fastapi.concurrency import run_in_threadpool
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.conversation import Conversation
from app.models.message import Message
from app.services.ai_service import chat_with_history

HISTORY_LIMIT = 10


async def get_or_create_conversation(db: AsyncSession, user_id: uuid.UUID,
                                     conversation_id: str | None, first_text: str) -> Conversation:
    if conversation_id:
        try:
            conv = await db.get(Conversation, uuid.UUID(conversation_id))
        except ValueError:
            conv = None
        if not conv or conv.user_id != user_id:
            raise HTTPException(status_code=404, detail="Conversation not found")
        return conv
    conv = Conversation(user_id=user_id, title=first_text[:50])
    db.add(conv)
    await db.commit()
    await db.refresh(conv)
    return conv


async def save_message(db: AsyncSession, conversation_id: uuid.UUID, role: str, content: str) -> None:
    db.add(Message(conversation_id=conversation_id, role=role, content=content))
    await db.commit()


async def load_history(db: AsyncSession, conversation_id: uuid.UUID) -> list[dict]:
    result = await db.execute(
        select(Message)
        .where(Message.conversation_id == conversation_id)
        .order_by(Message.created_at.desc())
        .limit(HISTORY_LIMIT)
    )
    msgs = list(reversed(result.scalars().all()))
    return [{"role": m.role, "content": m.content} for m in msgs]


async def chat_reply(db: AsyncSession, user_id: uuid.UUID, conversation_id: str | None,
                     text: str, voice: bool = False) -> tuple[uuid.UUID, str]:
    conv = await get_or_create_conversation(db, user_id, conversation_id, text)
    await save_message(db, conv.id, "user", text)
    history = await load_history(db, conv.id)
    reply = await run_in_threadpool(chat_with_history, history, voice)
    await save_message(db, conv.id, "assistant", reply)
    return conv.id, reply