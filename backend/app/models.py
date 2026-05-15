from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, ForeignKey, Enum
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
import enum
from app.database import Base


class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, unique=True, index=True, nullable=False)
    email = Column(String, unique=True, index=True, nullable=False)
    hashed_password = Column(String, nullable=False)
    points = Column(Integer, default=0)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    poll_votes = relationship("PollVote", back_populates="user")
    predictions = relationship("Prediction", back_populates="user")


class Match(Base):
    __tablename__ = "matches"
    id = Column(Integer, primary_key=True, index=True)
    external_id = Column(String, unique=True, index=True)
    team1 = Column(String, nullable=False)
    team2 = Column(String, nullable=False)
    venue = Column(String)
    status = Column(String, default="upcoming")  # upcoming | live | completed
    team1_score = Column(String, default="0/0")
    team2_score = Column(String, default="0/0")
    current_over = Column(Float, default=0.0)
    batting_team = Column(String)
    live_data = Column(String)  # JSON blob from cricket API
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    polls = relationship("Poll", back_populates="match")


class PollType(str, enum.Enum):
    wicket = "wicket"
    six = "six"
    boundary = "boundary"
    over_end = "over_end"
    custom = "custom"


class Poll(Base):
    __tablename__ = "polls"
    id = Column(Integer, primary_key=True, index=True)
    match_id = Column(Integer, ForeignKey("matches.id"), nullable=False)
    question = Column(String, nullable=False)
    poll_type = Column(String, default="custom")
    options = Column(String, nullable=False)  # JSON: ["Yes", "No"]
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    expires_at = Column(DateTime(timezone=True))

    match = relationship("Match", back_populates="polls")
    votes = relationship("PollVote", back_populates="poll")


class PollVote(Base):
    __tablename__ = "poll_votes"
    id = Column(Integer, primary_key=True, index=True)
    poll_id = Column(Integer, ForeignKey("polls.id"), nullable=False)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    option_index = Column(Integer, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    poll = relationship("Poll", back_populates="votes")
    user = relationship("User", back_populates="poll_votes")


class PredictionCategory(str, enum.Enum):
    next_wicket = "next_wicket"
    top_scorer = "top_scorer"
    match_winner = "match_winner"
    next_six = "next_six"
    runs_in_over = "runs_in_over"


class Prediction(Base):
    __tablename__ = "predictions"
    id = Column(Integer, primary_key=True, index=True)
    match_id = Column(Integer, nullable=False)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    category = Column(String, nullable=False)
    predicted_value = Column(String, nullable=False)
    actual_value = Column(String)
    is_correct = Column(Boolean)
    points_earned = Column(Integer, default=0)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    user = relationship("User", back_populates="predictions")
