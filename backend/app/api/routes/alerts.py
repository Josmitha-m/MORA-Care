import uuid
from datetime import date, datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user, require_roles
from app.models.alert_event import AlertEvent
from app.models.entities import Alert, PatientProfile, PHCProfile, User
from app.models.enums import UserRole
from app.schemas.alert import AlertEscalateRequest, AlertResolveRequest
from app.services.alert_engine import AlertEngine
from app.services.notification_service import NotificationService

router = APIRouter(prefix="/alerts", tags=["alerts"])


@router.get("/me")
def alerts_me(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    query = db.query(Alert)
    if current_user.role in [UserRole.patient, UserRole.postpartum]:
        profile = db.query(PatientProfile).filter(PatientProfile.user_id == current_user.id).first()
        if not profile:
            return {"items": [], "count": 0}
        query = query.filter(Alert.patient_id == profile.id)
    elif current_user.role == UserRole.doctor:
        patient_ids = [p.id for p in db.query(PatientProfile).filter(PatientProfile.assigned_doctor_id == current_user.id).all()]
        query = query.filter(Alert.patient_id.in_(patient_ids) if patient_ids else False)
    elif current_user.role == UserRole.phc:
        phc = db.query(PHCProfile).filter(PHCProfile.user_id == current_user.id).first()
        if not phc:
            return {"items": [], "count": 0}
        patient_ids = [p.id for p in db.query(PatientProfile).filter(PatientProfile.district.ilike(phc.district)).all()]
        query = query.filter(Alert.patient_id.in_(patient_ids) if patient_ids else False)
    # admin sees all
    alerts = query.order_by(Alert.created_at.desc()).all()
    return {"items": alerts, "count": len(alerts)}


@router.get("/{alert_id}")
def alert_detail(
    alert_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    alert = db.get(Alert, alert_id)
    if not alert:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Alert not found")
    events = db.query(AlertEvent).filter(AlertEvent.alert_id == alert.id).order_by(AlertEvent.created_at.desc()).all()
    notification_service = NotificationService(db)
    notification_service.log_event(alert.id, "viewed", performed_by=current_user.id)
    db.commit()
    return {"alert": alert, "events": events}


@router.put("/{alert_id}/resolve")
def resolve_alert(
    alert_id: uuid.UUID,
    payload: AlertResolveRequest,
    current_user: User = Depends(require_roles([UserRole.doctor, UserRole.admin])),
    db: Session = Depends(get_db),
) -> dict:
    alert = db.get(Alert, alert_id)
    if not alert:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Alert not found")
    alert.is_resolved = True
    alert.resolved_at = datetime.now(tz=timezone.utc)
    if payload.resolution_note:
        alert.message = f"{alert.message}\nResolution: {payload.resolution_note}"
    notification_service = NotificationService(db)
    notification_service.log_event(alert.id, "resolved", performed_by=current_user.id)
    db.commit()
    return {"message": "Alert resolved"}


@router.put("/{alert_id}/escalate")
def escalate_alert(
    alert_id: uuid.UUID,
    payload: AlertEscalateRequest,
    current_user: User = Depends(require_roles([UserRole.doctor, UserRole.admin])),
    db: Session = Depends(get_db),
) -> dict:
    alert = db.get(Alert, alert_id)
    if not alert:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Alert not found")
    admins = db.query(User).filter(User.role == UserRole.admin).all()
    notification_service = NotificationService(db)
    for admin in admins:
        notification_service.create_in_app(
            user_id=admin.id,
            alert_id=alert.id,
            title="Alert Escalated",
            message=f"Alert escalated by {current_user.full_name}. {payload.note or ''}".strip(),
        )
    notification_service.log_event(alert.id, "escalated", performed_by=current_user.id)
    db.commit()
    return {"message": "Alert escalated"}


@router.get("/dashboard-summary")
def dashboard_summary(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    query = db.query(Alert)
    if current_user.role == UserRole.doctor:
        patient_ids = [p.id for p in db.query(PatientProfile).filter(PatientProfile.assigned_doctor_id == current_user.id).all()]
        query = query.filter(Alert.patient_id.in_(patient_ids) if patient_ids else False)
    elif current_user.role in [UserRole.patient, UserRole.postpartum]:
        profile = db.query(PatientProfile).filter(PatientProfile.user_id == current_user.id).first()
        query = query.filter(Alert.patient_id == profile.id if profile else False)
    elif current_user.role == UserRole.phc:
        phc = db.query(PHCProfile).filter(PHCProfile.user_id == current_user.id).first()
        patient_ids = (
            [p.id for p in db.query(PatientProfile).filter(PatientProfile.district.ilike(phc.district)).all()]
            if phc
            else []
        )
        query = query.filter(Alert.patient_id.in_(patient_ids) if patient_ids else False)
    alerts = query.all()
    resolved_today = (
        query.filter(Alert.is_resolved.is_(True), func.date(Alert.resolved_at) == date.today()).count()
    )
    return {
        "critical": len([a for a in alerts if a.severity.value == "critical"]),
        "high": len([a for a in alerts if a.severity.value == "high"]),
        "medium": len([a for a in alerts if a.severity.value == "medium"]),
        "resolved_today": resolved_today,
    }


@router.post("/offline-check")
def run_offline_check(
    _: User = Depends(require_roles([UserRole.admin])),
    db: Session = Depends(get_db),
) -> dict:
    engine = AlertEngine(db)
    count = engine.evaluate_offline_devices()
    return {"message": "Offline check complete", "alerts_processed": count}
