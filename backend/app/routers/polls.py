from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import Optional
import json
from datetime import datetime, timedelta

from app.database import get_db
from app import models, schemas
from app.auth import get_current_user, get_optional_user
from app.websocket_manager import manager

router = APIRouter(redirect_slashes=False)

EVENT_POLL_TEMPLATES = {
    "wicket": {
        "question": "Will the next batsman score a boundary on the first ball?",
        "options": ["Yes!", "No, he'll defend", "He'll get out too!"],
    },
    "six": {
        "question": "Will this batsman hit another six this over?",
        "options": ["Absolutely!", "Maybe", "No chance"],
    },
    "over_end": {
        "question": "How many runs in the next over?",
        "options": ["0-5 (Maiden-ish)", "6-9 (Average)", "10-14 (Good)", "15+ (Carnage!)"],
    },
}


@router.get("/{match_id}", response_model=list[schemas.PollOut])
def get_polls(
    match_id: int,
    db: Session = Depends(get_db),
    current_user: Optional[models.User] = Depends(get_optional_user),
):
    polls = (
        db.query(models.Poll)
        .filter(models.Poll.match_id == match_id, models.Poll.is_active == True)
        .order_by(models.Poll.created_at.desc())
        .limit(5)
        .all()
    )
    return [_serialize_poll(p, db, current_user) for p in polls]


@router.post("/", response_model=schemas.PollOut)
def create_poll(
    poll_in: schemas.PollCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    poll = models.Poll(
        match_id=poll_in.match_id,
        question=poll_in.question,
        options=json.dumps(poll_in.options),
        poll_type=poll_in.poll_type,
        expires_at=datetime.utcnow() + timedelta(minutes=2),
    )
    db.add(poll)
    db.commit()
    db.refresh(poll)
    return _serialize_poll(poll, db, current_user)


@router.post("/{poll_id}/vote", response_model=schemas.PollOut)
async def vote_poll(
    poll_id: int,
    vote: schemas.PollVoteCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    poll = db.query(models.Poll).filter(models.Poll.id == poll_id).first()
    if not poll or not poll.is_active:
        raise HTTPException(status_code=404, detail="Poll not found or closed")

    options = json.loads(poll.options)
    if vote.option_index < 0 or vote.option_index >= len(options):
        raise HTTPException(status_code=400, detail="Invalid option")

    existing = (
        db.query(models.PollVote)
        .filter(models.PollVote.poll_id == poll_id, models.PollVote.user_id == current_user.id)
        .first()
    )
    if existing:
        raise HTTPException(status_code=400, detail="Already voted")

    vote_obj = models.PollVote(poll_id=poll_id, user_id=current_user.id, option_index=vote.option_index)
    db.add(vote_obj)
    db.commit()

    result = _serialize_poll(poll, db, current_user)

    # Broadcast updated poll results
    await manager.broadcast_to_match(poll.match_id, {
        "event_type": "poll_update",
        "match_id": poll.match_id,
        "data": {"poll_id": poll_id, "results": [r.dict() for r in result.results]},
    })

    return result


def _serialize_poll(poll: models.Poll, db: Session, user: Optional[models.User]) -> schemas.PollOut:
    options = json.loads(poll.options)
    votes = db.query(models.PollVote).filter(models.PollVote.poll_id == poll.id).all()
    total = len(votes)

    counts = [0] * len(options)
    user_voted = None
    for v in votes:
        if v.option_index < len(counts):
            counts[v.option_index] += 1
        if user and v.user_id == user.id:
            user_voted = v.option_index

    results = [
        schemas.PollOptionResult(
            option=opt,
            votes=counts[i],
            percentage=round(counts[i] / total * 100, 1) if total else 0,
        )
        for i, opt in enumerate(options)
    ]

    return schemas.PollOut(
        id=poll.id,
        match_id=poll.match_id,
        question=poll.question,
        poll_type=poll.poll_type,
        options=options,
        results=results,
        is_active=poll.is_active,
        user_voted=user_voted,
    )


async def create_event_poll(db: Session, match: models.Match, event_type: str):
    """Called by the cricket poller to auto-create polls on key events."""
    template = EVENT_POLL_TEMPLATES.get(event_type)
    if not template:
        return

    poll = models.Poll(
        match_id=match.id,
        question=template["question"],
        options=json.dumps(template["options"]),
        poll_type=event_type,
        expires_at=datetime.utcnow() + timedelta(minutes=2),
    )
    db.add(poll)
    db.commit()
    db.refresh(poll)

    poll_data = {
        "event_type": "poll_created",
        "match_id": match.id,
        "data": {
            "poll_id": poll.id,
            "question": poll.question,
            "options": template["options"],
            "poll_type": event_type,
        },
    }
    await manager.broadcast_to_match(match.id, poll_data)
