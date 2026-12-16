from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from datetime import date

from app.core.database import get_db
from app.core.security import require_role
from app.models.entities import User
from app.models.enums import UserRole
from app.schemas.patient_alerts import AlertHistoryResponse, EmergencyContactResponse
from app.schemas.patient import PatientCompleteProfileRequest, PatientMeUpdateRequest
from app.services.patient_care_service import PatientCareService
from app.services.patient_service import PatientService

router = APIRouter(prefix="/patient", tags=["module6-patient"])


@router.post("/complete-profile")
def complete_profile(
    payload: PatientMeUpdateRequest,
    current_user: User = Depends(require_role(UserRole.patient)),
    db: Session = Depends(get_db),
) -> dict:
    service = PatientService(db)
    profile = service.complete_profile(current_user, payload)
    return {"message": "Profile completed successfully", "patient_code": profile.patient_code}


@router.get("/me")
def get_me(
    current_user: User = Depends(require_role(UserRole.patient)),
    db: Session = Depends(get_db),
) -> dict:
    service = PatientService(db)
    return service.get_me(current_user)


@router.put("/me")
def update_me(
    payload: PatientCompleteProfileRequest,
    current_user: User = Depends(require_role(UserRole.patient)),
    db: Session = Depends(get_db),
) -> dict:
    service = PatientService(db)
    profile = service.update_me(current_user, payload.model_dump())
    return {"message": "Profile updated successfully", "patient_code": profile.patient_code}


@router.get("/reports-summary")
def reports_summary(
    current_user: User = Depends(require_role(UserRole.patient)),
    db: Session = Depends(get_db),
) -> dict:
    service = PatientService(db)
    return service.reports_summary(current_user)


@router.get("/dashboard-real")
def dashboard_real(
    current_user: User = Depends(require_role(UserRole.patient)),
    db: Session = Depends(get_db),
) -> dict:
    return PatientCareService(db).get_dashboard(current_user)


@router.get("/pregnancy-details")
def pregnancy_details(
    current_user: User = Depends(require_role(UserRole.patient)),
    db: Session = Depends(get_db),
) -> dict:
    return PatientCareService(db).get_pregnancy_details(current_user)


@router.put("/pregnancy-details")
def update_pregnancy_details(
    payload: dict,
    current_user: User = Depends(require_role(UserRole.patient)),
    db: Session = Depends(get_db),
) -> dict:
    due_raw = payload.get("expected_due_date")
    lmp_raw = payload.get("lmp_date")
    expected_due_date = date.fromisoformat(due_raw) if isinstance(due_raw, str) and due_raw else None
    lmp_date = date.fromisoformat(lmp_raw) if isinstance(lmp_raw, str) and lmp_raw else None
    return PatientCareService(db).update_pregnancy_details(current_user, expected_due_date, lmp_date)


@router.put("/health-profile")
def update_health_profile(
    payload: dict,
    current_user: User = Depends(require_role(UserRole.patient)),
    db: Session = Depends(get_db),
) -> dict:
    due_date = payload.get("due_date")
    parsed_due = date.fromisoformat(due_date) if isinstance(due_date, str) and due_date else due_date
    return PatientCareService(db).upsert_health_profile(
        current_user,
        pregnancy_week=payload.get("pregnancy_week"),
        due_date=parsed_due,
    )


@router.post("/device/connect")
def connect_device(
    payload: dict,
    current_user: User = Depends(require_role(UserRole.patient)),
    db: Session = Depends(get_db),
) -> dict:
    return PatientCareService(db).connect_device(current_user, payload)


@router.post("/device/disconnect")
def disconnect_device(
    current_user: User = Depends(require_role(UserRole.patient)),
    db: Session = Depends(get_db),
) -> dict:
    return PatientCareService(db).disconnect_device(current_user)


@router.get("/monitoring-real")
def monitoring_real(
    days: int = 7,
    current_user: User = Depends(require_role(UserRole.patient)),
    db: Session = Depends(get_db),
) -> dict:
    return PatientCareService(db).monitoring(current_user, days=days)


@router.get("/reminders")
def list_reminders(
    current_user: User = Depends(require_role(UserRole.patient)),
    db: Session = Depends(get_db),
) -> dict:
    return {"items": PatientCareService(db).reminders(current_user)}


@router.post("/reminders")
def add_reminder(
    payload: dict,
    current_user: User = Depends(require_role(UserRole.patient)),
    db: Session = Depends(get_db),
) -> dict:
    item = PatientCareService(db).add_reminder(current_user, payload)
    return {"message": "Reminder added", "item": item}


@router.put("/reminders/{reminder_id}/toggle")
def toggle_reminder(
    reminder_id: str,
    payload: dict,
    current_user: User = Depends(require_role(UserRole.patient)),
    db: Session = Depends(get_db),
) -> dict:
    return PatientCareService(db).toggle_reminder(current_user, reminder_id, bool(payload.get("is_completed")))


@router.post("/hydration")
def hydration_log(
    payload: dict,
    current_user: User = Depends(require_role(UserRole.patient)),
    db: Session = Depends(get_db),
) -> dict:
    PatientCareService(db).add_hydration(current_user, int(payload.get("amount_ml", 0)))
    return {"message": "Hydration logged"}


@router.post("/activity")
def activity_log(
    payload: dict,
    current_user: User = Depends(require_role(UserRole.patient)),
    db: Session = Depends(get_db),
) -> dict:
    PatientCareService(db).add_activity(current_user, payload.get("steps"), payload.get("exercise_minutes"))
    return {"message": "Activity logged"}


@router.get("/diet-suggestions")
def patient_diet_suggestions(
    current_user: User = Depends(require_role(UserRole.patient)),
    db: Session = Depends(get_db),
) -> dict:
    return {"items": PatientCareService(db).diet_suggestions(current_user)}


@router.put("/emergency-contact")
def save_emergency_contact(
    payload: dict,
    current_user: User = Depends(require_role(UserRole.patient)),
    db: Session = Depends(get_db),
) -> dict:
    return PatientCareService(db).upsert_emergency_contact(current_user, payload.get("name", ""), payload.get("phone_number", ""))


@router.get("/emergency-contact")
def get_emergency_contact(
    current_user: User = Depends(require_role(UserRole.patient)),
    db: Session = Depends(get_db),
) -> EmergencyContactResponse:
    return {"item": PatientCareService(db).get_emergency_contact(current_user)}


@router.post("/sos")
def trigger_sos(
    payload: dict,
    current_user: User = Depends(require_role(UserRole.patient)),
    db: Session = Depends(get_db),
) -> dict:
    return PatientCareService(db).trigger_sos(
        current_user,
        trigger_type=payload.get("trigger_type", "manual"),
        message=payload.get("message", "Emergency alert"),
    )


@router.post("/alerts/emergency-contact")
def save_alerts_emergency_contact(
    payload: dict,
    current_user: User = Depends(require_role(UserRole.patient)),
    db: Session = Depends(get_db),
) -> dict:
    return PatientCareService(db).upsert_emergency_contact(current_user, payload.get("name", ""), payload.get("phone_number", ""))


@router.get("/alerts/history")
def get_alerts_history(
    current_user: User = Depends(require_role(UserRole.patient)),
    db: Session = Depends(get_db),
) -> AlertHistoryResponse:
    return {"items": PatientCareService(db).alert_history(current_user)}


@router.post("/alerts/trigger-sos")
def trigger_alerts_sos(
    payload: dict,
    current_user: User = Depends(require_role(UserRole.patient)),
    db: Session = Depends(get_db),
) -> dict:
    response = PatientCareService(db).trigger_sos(
        current_user,
        trigger_type=payload.get("trigger_type", "manual"),
        message=payload.get("message", "Emergency alert"),
    )
    return {
        "success": True,
        "message": "SOS triggered",
        "sms_sent": response.get("sms_sent", False),
        "sms_failed": response.get("sms_failed", False),
        "doctor_notified": response.get("doctor_notified", False),
        "sms_error": response.get("sms_error"),
        "alert_id": response.get("alert_id"),
    }


@router.post("/alerts/sos")
def trigger_alerts_sos_alias(
    payload: dict,
    current_user: User = Depends(require_role(UserRole.patient)),
    db: Session = Depends(get_db),
) -> dict:
    return PatientCareService(db).trigger_sos(
        current_user,
        trigger_type=payload.get("trigger_type", "manual"),
        message=payload.get("message", "Emergency alert"),
    )


@router.delete("/alerts/history")
def clear_alerts_history(
    current_user: User = Depends(require_role(UserRole.patient)),
    db: Session = Depends(get_db),
) -> dict:
    return PatientCareService(db).clear_alert_history(current_user)


@router.post("/alerts/clear")
def clear_alerts_history_alias(
    current_user: User = Depends(require_role(UserRole.patient)),
    db: Session = Depends(get_db),
) -> dict:
    return PatientCareService(db).clear_alert_history(current_user)


@router.get("/complete-health-report")
def complete_health_report(
    current_user: User = Depends(require_role(UserRole.patient)),
    db: Session = Depends(get_db),
) -> dict:
    return PatientCareService(db).complete_health_report(current_user)
