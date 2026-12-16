import uuid

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import require_role, require_roles
from app.models.entities import User
from app.models.enums import UserRole
from app.services.monitoring_service import MonitoringService

router = APIRouter(prefix="/monitoring", tags=["module7-monitoring"])


@router.get("/patient/me")
def patient_me(
    current_user: User = Depends(require_role(UserRole.patient)),
    db: Session = Depends(get_db),
) -> dict:
    service = MonitoringService(db)
    return service.patient_me(current_user)


@router.get("/patient/{patient_id}")
def patient_metrics(
    patient_id: uuid.UUID,
    _: User = Depends(require_roles([UserRole.doctor, UserRole.admin])),
    db: Session = Depends(get_db),
) -> dict:
    service = MonitoringService(db)
    return service.patient_metrics(patient_id)


@router.get("/doctor/dashboard")
def doctor_dashboard(
    current_user: User = Depends(require_role(UserRole.doctor)),
    db: Session = Depends(get_db),
) -> dict:
    service = MonitoringService(db)
    return service.doctor_dashboard(current_user)


@router.get("/admin/overview")
def admin_overview(
    _: User = Depends(require_role(UserRole.admin)),
    db: Session = Depends(get_db),
) -> dict:
    service = MonitoringService(db)
    return service.admin_overview()


@router.get("/history/{patient_id}")
def metric_history(
    patient_id: uuid.UUID,
    days: int = Query(default=7, ge=1, le=30),
    metric: str = Query(default="heart_rate"),
    _: User = Depends(require_roles([UserRole.patient, UserRole.doctor, UserRole.admin])),
    db: Session = Depends(get_db),
) -> list[dict]:
    service = MonitoringService(db)
    return service.metric_history(patient_id=patient_id, days=days, metric=metric)
