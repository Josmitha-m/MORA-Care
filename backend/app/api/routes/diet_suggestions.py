from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import require_role
from app.models.entities import User
from app.models.enums import UserRole
from app.schemas.doctor import DietSuggestionCreateRequest
from app.services.doctor_service import DoctorService

router = APIRouter(prefix="/diet-suggestions", tags=["diet-suggestions"])


@router.post("")
def add_diet_suggestion(
    payload: DietSuggestionCreateRequest,
    current_user: User = Depends(require_role(UserRole.doctor)),
    db: Session = Depends(get_db),
) -> dict:
    return DoctorService(db).add_diet_suggestion(current_user, payload)
