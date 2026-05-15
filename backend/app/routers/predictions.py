from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.database import get_db
from app import models, schemas
from app.auth import get_current_user

router = APIRouter(redirect_slashes=False)

PREDICTION_QUESTIONS = {
    "match_winner": {
        "label": "Who will win the match?",
        "points": 50,
    },
    "top_scorer": {
        "label": "Who will be the top scorer?",
        "points": 30,
    },
    "next_wicket": {
        "label": "Which bowler takes the next wicket?",
        "points": 20,
    },
    "runs_in_over": {
        "label": "Runs scored in the next over?",
        "points": 15,
    },
    "next_six": {
        "label": "Will there be a six in the next over?",
        "points": 10,
    },
}


@router.get("/questions")
def get_prediction_questions():
    return [
        {"category": k, "label": v["label"], "points_on_correct": v["points"]}
        for k, v in PREDICTION_QUESTIONS.items()
    ]


@router.get("/{match_id}", response_model=list[schemas.PredictionOut])
def get_my_predictions(
    match_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    return (
        db.query(models.Prediction)
        .filter(
            models.Prediction.match_id == match_id,
            models.Prediction.user_id == current_user.id,
        )
        .all()
    )


@router.post("/", response_model=schemas.PredictionOut)
def submit_prediction(
    pred_in: schemas.PredictionCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    if pred_in.category not in PREDICTION_QUESTIONS:
        raise HTTPException(status_code=400, detail="Invalid prediction category")

    existing = (
        db.query(models.Prediction)
        .filter(
            models.Prediction.match_id == pred_in.match_id,
            models.Prediction.user_id == current_user.id,
            models.Prediction.category == pred_in.category,
        )
        .first()
    )
    if existing:
        raise HTTPException(status_code=400, detail="Prediction already submitted for this category")

    prediction = models.Prediction(
        match_id=pred_in.match_id,
        user_id=current_user.id,
        category=pred_in.category,
        predicted_value=pred_in.predicted_value,
    )
    db.add(prediction)
    db.commit()
    db.refresh(prediction)
    return prediction


@router.post("/{prediction_id}/resolve")
def resolve_prediction(
    prediction_id: int,
    actual_value: str,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    """Admin endpoint to resolve a prediction and award points."""
    prediction = db.query(models.Prediction).filter(models.Prediction.id == prediction_id).first()
    if not prediction:
        raise HTTPException(status_code=404, detail="Prediction not found")

    is_correct = prediction.predicted_value.lower().strip() == actual_value.lower().strip()
    points = PREDICTION_QUESTIONS.get(prediction.category, {}).get("points", 10) if is_correct else 0

    prediction.actual_value = actual_value
    prediction.is_correct = is_correct
    prediction.points_earned = points

    if is_correct:
        user = db.query(models.User).filter(models.User.id == prediction.user_id).first()
        if user:
            user.points += points

    db.commit()
    return {"resolved": True, "is_correct": is_correct, "points_awarded": points}
