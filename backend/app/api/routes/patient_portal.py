from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import hash_password, require_role, verify_password
from app.models.entities import User
from app.models.enums import UserRole
from app.models.patient_care import AlertLog, HealthReport
from app.models.session import UserSession
from app.services.patient_care_service import PatientCareService
from app.services.report_service import ReportService

router = APIRouter(tags=["patient-portal"])


@router.get("/reminders")
def list_reminders(
    current_user: User = Depends(require_role(UserRole.patient)),
    db: Session = Depends(get_db),
) -> dict:
    return {"items": PatientCareService(db).reminders(current_user)}


@router.post("/reminders")
def create_reminder(
    payload: dict,
    current_user: User = Depends(require_role(UserRole.patient)),
    db: Session = Depends(get_db),
) -> dict:
    item = PatientCareService(db).add_reminder(current_user, payload)
    return {"message": "Reminder saved", "item": item}


@router.patch("/reminders/{reminder_id}/complete")
def set_reminder_completion(
    reminder_id: str,
    payload: dict,
    current_user: User = Depends(require_role(UserRole.patient)),
    db: Session = Depends(get_db),
) -> dict:
    completed = bool(payload.get("is_completed", True))
    return PatientCareService(db).toggle_reminder(current_user, reminder_id, completed)


@router.get("/alerts")
def patient_alerts(
    current_user: User = Depends(require_role(UserRole.patient)),
    db: Session = Depends(get_db),
) -> dict:
    logs = db.query(AlertLog).filter(AlertLog.patient_user_id == current_user.id).order_by(AlertLog.created_at.desc()).all()
    return {"items": logs, "count": len(logs)}


@router.post("/alerts/contact")
def save_alert_contact(
    payload: dict,
    current_user: User = Depends(require_role(UserRole.patient)),
    db: Session = Depends(get_db),
) -> dict:
    return PatientCareService(db).upsert_emergency_contact(
        current_user,
        payload.get("name", ""),
        payload.get("phone_number", ""),
    )


@router.post("/alerts/sos")
def trigger_alert_sos(
    payload: dict,
    current_user: User = Depends(require_role(UserRole.patient)),
    db: Session = Depends(get_db),
) -> dict:
    return PatientCareService(db).trigger_sos(
        current_user,
        trigger_type=payload.get("trigger_type", "manual"),
        message=payload.get("message", "Emergency alert"),
    )


@router.get("/reports/generate")
def generate_report(
    current_user: User = Depends(require_role(UserRole.patient)),
    db: Session = Depends(get_db),
) -> dict:
    return PatientCareService(db).complete_health_report(current_user)


@router.get("/reports/full")
def full_report(
    current_user: User = Depends(require_role(UserRole.patient)),
    db: Session = Depends(get_db),
) -> dict:
    return PatientCareService(db).complete_health_report(current_user)


@router.get("/reports/download")
def download_report(
    report_id: str,
    current_user: User = Depends(require_role(UserRole.patient)),
    db: Session = Depends(get_db),
) -> StreamingResponse:
    report = db.query(HealthReport).filter(HealthReport.id == report_id, HealthReport.patient_user_id == current_user.id).first()
    if not report:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Report not found")
    pdf_bytes = ReportService(db).render_pdf("Complete Health Report", report.summary_json)
    return StreamingResponse(
        iter([pdf_bytes]),
        media_type="application/pdf",
        headers={"Content-Disposition": "attachment; filename=complete_health_report.pdf"},
    )


@router.get("/settings")
def get_settings(
    current_user: User = Depends(require_role(UserRole.patient)),
    db: Session = Depends(get_db),
) -> dict:
    contact = PatientCareService(db).get_emergency_contact(current_user)
    return {
        "profile": {
            "full_name": current_user.full_name,
            "phone_number": current_user.phone_number,
            "email": None,
        },
        "emergency_contact": contact,
        "notifications": {
            "reminders": True,
            "sos_confirmation": True,
            "appointment_alerts": True,
        },
    }


@router.put("/settings")
def update_settings(
    payload: dict,
    current_user: User = Depends(require_role(UserRole.patient)),
    db: Session = Depends(get_db),
) -> dict:
    profile = payload.get("profile") or {}
    emergency = payload.get("emergency_contact") or {}
    if isinstance(profile.get("full_name"), str) and profile["full_name"].strip():
        current_user.full_name = profile["full_name"].strip()
    if isinstance(profile.get("phone_number"), str) and profile["phone_number"].strip():
        current_user.phone_number = profile["phone_number"].strip()
    db.commit()
    if emergency.get("name") or emergency.get("phone_number"):
        PatientCareService(db).upsert_emergency_contact(
            current_user,
            emergency.get("name", ""),
            emergency.get("phone_number", ""),
        )
    return {"message": "Settings updated"}


@router.post("/settings/change-password")
def change_password(
    payload: dict,
    current_user: User = Depends(require_role(UserRole.patient)),
    db: Session = Depends(get_db),
) -> dict:
    current_password = str(payload.get("current_password") or "")
    new_password = str(payload.get("new_password") or "")
    confirm_password = str(payload.get("confirm_password") or "")

    if not verify_password(current_password, current_user.password_hash):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Current password is incorrect")
    if len(new_password) < 8:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="New password must be at least 8 characters")
    if new_password != confirm_password:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Password confirmation does not match")

    current_user.password_hash = hash_password(new_password)
    db.commit()
    return {"message": "Password updated"}


@router.post("/settings/logout-all")
def logout_all_devices(
    current_user: User = Depends(require_role(UserRole.patient)),
    db: Session = Depends(get_db),
) -> dict:
    db.query(UserSession).filter(UserSession.user_id == current_user.id, UserSession.is_active.is_(True)).update(
        {"is_active": False},
        synchronize_session=False,
    )
    db.commit()
    return {"message": "Logged out from all devices"}


@router.delete("/settings/delete-account")
def delete_account(
    payload: dict | None = None,
    current_user: User = Depends(require_role(UserRole.patient)),
    db: Session = Depends(get_db),
) -> dict:
    confirmation = str((payload or {}).get("confirmation") or "").strip().lower()
    if confirmation != "delete":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail='Type "delete" to confirm account removal')

    current_user.is_active = False
    db.query(UserSession).filter(UserSession.user_id == current_user.id).update({"is_active": False}, synchronize_session=False)
    db.commit()
    return {"message": "Account deactivated successfully"}
