from fastapi import APIRouter, Depends, WebSocket, WebSocketDisconnect
from sqlalchemy.orm import Session
from app.database import get_db
from app import models, schemas
from app.websocket_manager import manager

router = APIRouter(redirect_slashes=False)


@router.get("", response_model=list[schemas.MatchOut])
@router.get("/", response_model=list[schemas.MatchOut], include_in_schema=False)
def get_matches(status: str = None, db: Session = Depends(get_db)):
    q = db.query(models.Match)
    if status:
        q = q.filter(models.Match.status == status)
    return q.order_by(models.Match.created_at.desc()).all()


@router.get("/{match_id}", response_model=schemas.MatchOut)
def get_match(match_id: int, db: Session = Depends(get_db)):
    match = db.query(models.Match).filter(models.Match.id == match_id).first()
    if not match:
        from fastapi import HTTPException
        raise HTTPException(status_code=404, detail="Match not found")
    return match


@router.websocket("/{match_id}/ws")
async def match_websocket(websocket: WebSocket, match_id: int):
    await manager.connect(websocket, match_id)
    try:
        while True:
            # Keep connection alive, receive heartbeat pings
            data = await websocket.receive_text()
            if data == "ping":
                await websocket.send_text("pong")
    except WebSocketDisconnect:
        manager.disconnect(websocket, match_id)
