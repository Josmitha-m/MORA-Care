from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import require_role
from app.models.entities import User
from app.models.enums import UserRole
from app.schemas.doctor import AppointmentCreateRequest
from app.services.doctor_service import DoctorService
from app.services.patient_care_service import PatientCareService

router = APIRouter(prefix="/appointments", tags=["appointments"])


@router.post("")
def create_appointment(
    payload: AppointmentCreateRequest,
    current_user: User = Depends(require_role(UserRole.doctor)),
    db: Session = Depends(get_db),
) -> dict:
    return DoctorService(db).create_appointment(current_user, payload)


@router.get("/patient/next")
def patient_next_appointment(
    current_user: User = Depends(require_role(UserRole.patient)),
    db: Session = Depends(get_db),
) -> dict:
    return PatientCareService(db).get_next_appointment(current_user)
