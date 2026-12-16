import uuid
from datetime import date

from fastapi import APIRouter, Depends, Query
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import require_role, require_roles
from app.models.entities import User
from app.models.enums import UserRole
from app.services.report_service import ReportService

router = APIRouter(prefix="/reports", tags=["reports"])


@router.get("/patient/me/weekly")
def patient_weekly(
    current_user: User = Depends(require_role(UserRole.patient)),
    db: Session = Depends(get_db),
) -> dict:
    return ReportService(db).patient_weekly(current_user)


@router.get("/patient/me/pregnancy-progress")
def patient_progress(
    current_user: User = Depends(require_role(UserRole.patient)),
    db: Session = Depends(get_db),
) -> dict:
    return ReportService(db).patient_pregnancy_progress(current_user)


@router.get("/postpartum/me/recovery")
def postpartum_recovery(
    current_user: User = Depends(require_role(UserRole.postpartum)),
    db: Session = Depends(get_db),
) -> dict:
    return ReportService(db).postpartum_recovery(current_user)


@router.get("/doctor/summary")
def doctor_summary(
    current_user: User = Depends(require_role(UserRole.doctor)),
    db: Session = Depends(get_db),
) -> dict:
    return ReportService(db).doctor_summary(current_user)


@router.get("/doctor/patient/{patient_id}")
def doctor_patient_report(
    patient_id: uuid.UUID,
    current_user: User = Depends(require_role(UserRole.doctor)),
    db: Session = Depends(get_db),
) -> dict:
    return ReportService(db).doctor_patient_report(current_user, patient_id)


@router.get("/admin/hospital")
def admin_hospital(
    _: User = Depends(require_role(UserRole.admin)),
    db: Session = Depends(get_db),
) -> dict:
    return ReportService(db).admin_hospital_report()


@router.get("/admin/devices")
def admin_devices(
    _: User = Depends(require_role(UserRole.admin)),
    db: Session = Depends(get_db),
) -> dict:
    return ReportService(db).admin_devices_report()


@router.get("/phc/village-summary")
def phc_village_summary(
    district: str | None = Query(default=None),
    _: User = Depends(require_roles([UserRole.phc, UserRole.admin])),
    db: Session = Depends(get_db),
) -> dict:
    return ReportService(db).phc_village_summary(district=district)


@router.get("/pdf/patient/{patient_id}")
def patient_pdf(
    patient_id: uuid.UUID,
    current_user: User = Depends(require_roles([UserRole.patient, UserRole.doctor, UserRole.admin])),
    db: Session = Depends(get_db),
) -> StreamingResponse:
    service = ReportService(db)
    data = {"patient_id": str(patient_id), "type": "Patient Summary", "generated_for": current_user.full_name}
    pdf_bytes = service.render_pdf("Weekly Patient Report", data)
    service._log_download(current_user.id, "weekly_patient_report", target_id=patient_id)
    return StreamingResponse(iter([pdf_bytes]), media_type="application/pdf", headers={"Content-Disposition": "attachment; filename=patient_report.pdf"})


@router.get("/pdf/doctor-summary")
def doctor_summary_pdf(
    current_user: User = Depends(require_role(UserRole.doctor)),
    db: Session = Depends(get_db),
) -> StreamingResponse:
    service = ReportService(db)
    data = service.doctor_summary(current_user)
    pdf_bytes = service.render_pdf("Doctor Summary Report", data)
    service._log_download(current_user.id, "doctor_summary_report")
    return StreamingResponse(iter([pdf_bytes]), media_type="application/pdf", headers={"Content-Disposition": "attachment; filename=doctor_summary.pdf"})


@router.get("/pdf/hospital")
def hospital_pdf(
    current_user: User = Depends(require_role(UserRole.admin)),
    db: Session = Depends(get_db),
) -> StreamingResponse:
    service = ReportService(db)
    data = service.admin_hospital_report()
    pdf_bytes = service.render_pdf("Hospital Analytics Report", data)
    service._log_download(current_user.id, "hospital_analytics_report")
    return StreamingResponse(iter([pdf_bytes]), media_type="application/pdf", headers={"Content-Disposition": "attachment; filename=hospital_report.pdf"})
