import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from contextlib import asynccontextmanager
import asyncio

from app.database import engine, Base, SessionLocal
from app.routers import matches, polls, predictions, users
from app.websocket_manager import manager
from app.cricket_api import start_match_poller
from app import models

def seed_mock_match():
    db = SessionLocal()
    try:
        existing = db.query(models.Match).filter(models.Match.external_id == "mock-match-001").first()
        if not existing:
            mock = models.Match(
                external_id="mock-match-001",
                team1="Mumbai Indians",
                team2="Chennai Super Kings",
                venue="Wankhede Stadium, Mumbai",
                status="live",
                team1_score="185/4 (18.3)",
                team2_score="142/6 (16.0)",
                current_over=18.3,
                batting_team="Mumbai Indians",
            )
            db.add(mock)
            db.commit()
    finally:
        db.close()

@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    seed_mock_match()
    poller_task = asyncio.create_task(start_match_poller())
    yield
    poller_task.cancel()

app = FastAPI(title="CricketPulse API", version="1.0.0", lifespan=lifespan)

# CORS_ORIGINS env var lets Cloud Run / staging override allowed origins.
# Locally defaults to the Vite dev server.
_cors_origins = os.getenv("CORS_ORIGINS", "http://localhost:5173").split(",")

app.add_middleware(
    CORSMiddleware,
    allow_origins=_cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(users.router, prefix="/api/users", tags=["users"])
app.include_router(matches.router, prefix="/api/matches", tags=["matches"])
app.include_router(polls.router, prefix="/api/polls", tags=["polls"])
app.include_router(predictions.router, prefix="/api/predictions", tags=["predictions"])

@app.get("/health")
def health():
    return {"status": "ok"}

# Serve the React build when running in production (inside the Docker image,
# `./static` is the Vite `dist/` folder copied in during the multi-stage build).
_static_dir = os.path.join(os.path.dirname(__file__), "..", "static")
if os.path.isdir(_static_dir):
    app.mount("/", StaticFiles(directory=_static_dir, html=True), name="frontend")
