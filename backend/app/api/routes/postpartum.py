from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import require_role
from app.models.entities import User
from app.models.enums import UserRole
from app.services.postpartum_service import PostpartumService

router = APIRouter(prefix="/postpartum", tags=["postpartum"])


@router.get("/dashboard")
def postpartum_dashboard(
    current_user: User = Depends(require_role(UserRole.postpartum)),
    db: Session = Depends(get_db),
) -> dict:
    return PostpartumService(db).dashboard(current_user)


@router.get("/profile")
def postpartum_profile(
    current_user: User = Depends(require_role(UserRole.postpartum)),
    db: Session = Depends(get_db),
) -> dict:
    return PostpartumService(db).get_profile(current_user)


@router.put("/profile")
def postpartum_profile_update(
    payload: dict,
    current_user: User = Depends(require_role(UserRole.postpartum)),
    db: Session = Depends(get_db),
) -> dict:
    return PostpartumService(db).update_profile(current_user, payload)


@router.put("/days-postpartum")
def postpartum_days_update(
    payload: dict,
    current_user: User = Depends(require_role(UserRole.postpartum)),
    db: Session = Depends(get_db),
) -> dict:
    raw = payload.get("days_postpartum")
    try:
        days = int(raw) if raw is not None else 0
    except (TypeError, ValueError):
        days = 0
    return PostpartumService(db).update_days_postpartum(current_user, days)
