from pydantic import BaseModel, EmailStr
from typing import Optional, List
from datetime import datetime


# --- Auth ---
class UserCreate(BaseModel):
    username: str
    email: EmailStr
    password: str

class UserOut(BaseModel):
    id: int
    username: str
    email: str
    points: int
    class Config:
        from_attributes = True

class Token(BaseModel):
    access_token: str
    token_type: str

class LoginRequest(BaseModel):
    username: str
    password: str


# --- Match ---
class MatchOut(BaseModel):
    id: int
    external_id: str
    team1: str
    team2: str
    venue: Optional[str]
    status: str
    team1_score: str
    team2_score: str
    current_over: float
    batting_team: Optional[str]
    class Config:
        from_attributes = True


# --- Poll ---
class PollCreate(BaseModel):
    match_id: int
    question: str
    options: List[str]
    poll_type: str = "custom"

class PollVoteCreate(BaseModel):
    option_index: int

class PollOptionResult(BaseModel):
    option: str
    votes: int
    percentage: float

class PollOut(BaseModel):
    id: int
    match_id: int
    question: str
    poll_type: str
    options: List[str]
    results: List[PollOptionResult]
    is_active: bool
    user_voted: Optional[int] = None
    class Config:
        from_attributes = True


# --- Prediction ---
class PredictionCreate(BaseModel):
    match_id: int
    category: str
    predicted_value: str

class PredictionOut(BaseModel):
    id: int
    match_id: int
    category: str
    predicted_value: str
    actual_value: Optional[str]
    is_correct: Optional[bool]
    points_earned: int
    class Config:
        from_attributes = True


# --- Leaderboard ---
class LeaderboardEntry(BaseModel):
    rank: int
    username: str
    points: int


# --- WebSocket Events ---
class WSEvent(BaseModel):
    event_type: str  # score_update | wicket | six | boundary | poll_created | poll_result
    match_id: int
    data: dict
