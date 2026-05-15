import asyncio
import httpx
import json
import os
from datetime import datetime
from sqlalchemy.orm import Session
from app.database import SessionLocal
from app import models
from app.websocket_manager import manager

CRICAPI_KEY = os.getenv("CRICAPI_KEY", "")
CRICAPI_BASE = "https://api.cricapi.com/v1"
POLL_INTERVAL = int(os.getenv("POLL_INTERVAL_SECONDS", "15"))

# Tracks last known scores to detect events
_last_state: dict = {}


async def fetch_live_matches() -> list:
    if not CRICAPI_KEY:
        return _mock_live_matches()
    async with httpx.AsyncClient(timeout=10) as client:
        resp = await client.get(f"{CRICAPI_BASE}/currentMatches", params={"apikey": CRICAPI_KEY, "offset": 0})
        if resp.status_code == 200:
            data = resp.json()
            return data.get("data", [])
    return []


async def fetch_match_score(match_id: str) -> dict:
    if not CRICAPI_KEY:
        return _mock_match_score(match_id)
    async with httpx.AsyncClient(timeout=10) as client:
        resp = await client.get(f"{CRICAPI_BASE}/match_scorecard", params={"apikey": CRICAPI_KEY, "id": match_id})
        if resp.status_code == 200:
            return resp.json().get("data", {})
    return {}


def _mock_live_matches() -> list:
    return [
        {
            "id": "mock-match-001",
            "name": "Mumbai Indians vs Chennai Super Kings",
            "teams": ["Mumbai Indians", "Chennai Super Kings"],
            "venue": "Wankhede Stadium, Mumbai",
            "status": "live",
            "score": [
                {"r": 185, "w": 4, "o": 18.3, "inning": "Mumbai Indians Inning 1"},
                {"r": 142, "w": 6, "o": 16.0, "inning": "Chennai Super Kings Inning 1"},
            ],
        }
    ]


def _mock_match_score(match_id: str) -> dict:
    import random
    runs = random.randint(0, 6)
    wicket = random.random() < 0.08  # 8% chance of wicket per update
    return {
        "id": match_id,
        "name": "Mumbai Indians vs Chennai Super Kings",
        "teams": ["Mumbai Indians", "Chennai Super Kings"],
        "venue": "Wankhede Stadium",
        "status": "live",
        "score": [
            {
                "r": 185 + runs,
                "w": 4 + (1 if wicket else 0),
                "o": 18.3,
                "inning": "Mumbai Indians Inning 1"
            }
        ],
        "batting_team": "Mumbai Indians",
    }


def _detect_events(match_id: str, new_score: dict) -> list:
    """Compare old vs new score state and return detected events."""
    events = []
    old = _last_state.get(match_id, {})

    new_scores = new_score.get("score", [])
    old_scores = old.get("score", [])

    for i, innings in enumerate(new_scores):
        old_innings = old_scores[i] if i < len(old_scores) else {}
        new_runs = innings.get("r", 0)
        new_wickets = innings.get("w", 0)
        old_runs = old_innings.get("r", 0)
        old_wickets = old_innings.get("w", 0)

        run_diff = new_runs - old_runs
        wicket_diff = new_wickets - old_wickets

        if wicket_diff > 0:
            events.append({"type": "wicket", "wickets_fallen": wicket_diff, "innings": i})
        if run_diff == 6:
            events.append({"type": "six", "innings": i})
        elif run_diff == 4:
            events.append({"type": "boundary", "innings": i})

    _last_state[match_id] = new_score
    return events


async def _sync_match_to_db(db: Session, raw: dict):
    external_id = raw.get("id", "")
    match = db.query(models.Match).filter(models.Match.external_id == external_id).first()

    scores = raw.get("score", [])
    team1_score = f"{scores[0]['r']}/{scores[0]['w']} ({scores[0]['o']})" if scores else "0/0"
    team2_score = f"{scores[1]['r']}/{scores[1]['w']} ({scores[1]['o']})" if len(scores) > 1 else "0/0"

    if not match:
        teams = raw.get("teams", ["Team A", "Team B"])
        match = models.Match(
            external_id=external_id,
            team1=teams[0] if teams else "Team A",
            team2=teams[1] if len(teams) > 1 else "Team B",
            venue=raw.get("venue", ""),
            status="live",
            team1_score=team1_score,
            team2_score=team2_score,
            current_over=float(scores[0].get("o", 0)) if scores else 0.0,
            batting_team=raw.get("batting_team", ""),
            live_data=json.dumps(raw),
        )
        db.add(match)
    else:
        match.status = "live"
        match.team1_score = team1_score
        match.team2_score = team2_score
        match.current_over = float(scores[0].get("o", 0)) if scores else 0.0
        match.batting_team = raw.get("batting_team", match.batting_team)
        match.live_data = json.dumps(raw)

    db.commit()
    db.refresh(match)
    return match


async def _handle_events(db: Session, match: models.Match, events: list):
    from app.routers.polls import create_event_poll

    for event in events:
        etype = event["type"]
        event_payload = {
            "event_type": etype,
            "match_id": match.id,
            "data": {
                "team1": match.team1,
                "team2": match.team2,
                "team1_score": match.team1_score,
                "team2_score": match.team2_score,
                "over": match.current_over,
                **event,
            },
        }
        await manager.broadcast_to_match(match.id, event_payload)

        # Auto-create polls on key events
        if etype in ("wicket", "six"):
            await create_event_poll(db, match, etype)


async def start_match_poller():
    """Background task: poll cricket API every N seconds."""
    while True:
        try:
            live_matches = await fetch_live_matches()
            db = SessionLocal()
            try:
                for raw_match in live_matches:
                    match_id = raw_match.get("id")
                    score_data = await fetch_match_score(match_id)
                    if not score_data:
                        continue

                    events = _detect_events(match_id, score_data)
                    match = await _sync_match_to_db(db, score_data)

                    # Broadcast live score update
                    await manager.broadcast_to_match(match.id, {
                        "event_type": "score_update",
                        "match_id": match.id,
                        "data": {
                            "team1": match.team1,
                            "team2": match.team2,
                            "team1_score": match.team1_score,
                            "team2_score": match.team2_score,
                            "current_over": match.current_over,
                            "batting_team": match.batting_team,
                            "status": match.status,
                        },
                    })

                    if events:
                        await _handle_events(db, match, events)
            finally:
                db.close()
        except Exception as e:
            print(f"[Poller Error] {e}")

        await asyncio.sleep(POLL_INTERVAL)
