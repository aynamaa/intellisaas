from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import settings
from app.api.auth.router import router as auth_router
from app.api.documents.router import router as documents_router
from app.api.voice.router import router as voice_router
from app.services.voice_service import load_voice_models


@asynccontextmanager
async def lifespan(app: FastAPI):
    load_voice_models()
    yield


app = FastAPI(
    title=settings.APP_NAME,
    version="0.1.0",
    docs_url="/docs" if settings.DEBUG else None,
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(documents_router)
app.include_router(voice_router)


@app.get("/health")
async def health_check():
    return {"status": "ok", "app": settings.APP_NAME}
