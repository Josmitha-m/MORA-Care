import uuid
from datetime import date

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import require_role
from app.models.entities import User
from app.models.enums import UserRole
from app.services.analytics_service import AnalyticsService

router = APIRouter(prefix="/analytics", tags=["analytics"])


@router.get("/admin/dashboard")
def admin_dashboard(
    start_date: date | None = Query(default=None),
    end_date: date | None = Query(default=None),
    _: User = Depends(require_role(UserRole.admin)),
    db: Session = Depends(get_db),
) -> dict:
    return AnalyticsService(db).admin_dashboard(start_date=start_date, end_date=end_date)


@router.get("/admin/regional")
def admin_regional(
    district: str | None = Query(default=None),
    _: User = Depends(require_role(UserRole.admin)),
    db: Session = Depends(get_db),
) -> list[dict]:
    return AnalyticsService(db).regional_stats(district=district)


@router.get("/admin/device-usage")
def admin_device_usage(
    _: User = Depends(require_role(UserRole.admin)),
    db: Session = Depends(get_db),
) -> dict:
    return AnalyticsService(db).device_usage()


@router.get("/doctor/performance")
def doctor_performance(
    doctor_id: uuid.UUID | None = Query(default=None),
    current_user: User = Depends(require_role(UserRole.doctor)),
    db: Session = Depends(get_db),
) -> dict:
    target_id = doctor_id or current_user.id
    return AnalyticsService(db).doctor_performance(target_id)


@router.get("/phc/overview")
def phc_overview(
    current_user: User = Depends(require_role(UserRole.phc)),
    db: Session = Depends(get_db),
) -> dict:
    return AnalyticsService(db).phc_overview(current_user.id)
