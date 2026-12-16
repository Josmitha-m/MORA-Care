import uuid
from datetime import date, datetime, timedelta

from fastapi import HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.doctor_note import DoctorNote
from app.models.device_reading import DeviceReading
from app.models.entities import Alert, Appointment, Device, DoctorProfile, PatientProfile, PostpartumProfile, User
from app.models.enums import DeviceStatus, UserRole
from app.models.prescription import Prescription
from app.models.report_download_log import ReportDownloadLog
from app.services.pdf_service import PDFService


class ReportService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.pdf = PDFService()

    def _log_download(self, user_id: uuid.UUID, report_type: str, target_id: uuid.UUID | None = None) -> None:
        self.db.add(ReportDownloadLog(user_id=user_id, report_type=report_type, target_id=target_id))
        self.db.commit()

    def patient_weekly(self, current_user: User) -> dict:
        profile = self.db.query(PatientProfile).filter(PatientProfile.user_id == current_user.id).first()
        if not profile:
            raise HTTPException(status_code=404, detail="Patient profile not found")
        since = datetime.utcnow() - timedelta(days=7)
        q = self.db.query(DeviceReading).filter(DeviceReading.patient_id == profile.id, DeviceReading.recorded_at >= since)
        avg_hr = q.with_entities(func.avg(DeviceReading.heart_rate)).scalar()
        avg_spo2 = q.with_entities(func.avg(DeviceReading.spo2)).scalar()
        avg_temp = q.with_entities(func.avg(DeviceReading.temperature)).scalar()
        alerts_count = self.db.query(func.count(Alert.id)).filter(Alert.patient_id == profile.id, Alert.created_at >= since).scalar() or 0
        notes_count = self.db.query(func.count(DoctorNote.id)).filter(DoctorNote.patient_id == profile.id, DoctorNote.created_at >= since).scalar() or 0
        return {
            "avg_heart_rate": round(avg_hr, 2) if avg_hr else None,
            "avg_spo2": round(avg_spo2, 2) if avg_spo2 else None,
            "avg_temp": round(avg_temp, 2) if avg_temp else None,
            "alerts_count": alerts_count,
            "doctor_notes_count": notes_count,
            "pdf_url": f"/api/reports/pdf/patient/{profile.id}",
        }

    def patient_pregnancy_progress(self, current_user: User) -> dict:
        profile = self.db.query(PatientProfile).filter(PatientProfile.user_id == current_user.id).first()
        if not profile:
            raise HTTPException(status_code=404, detail="Patient profile not found")
        appointments = self.db.query(func.count(Appointment.id)).filter(Appointment.patient_id == profile.id).scalar() or 0
        trend = (
            self.db.query(DeviceReading)
            .filter(DeviceReading.patient_id == profile.id)
            .order_by(DeviceReading.recorded_at.desc())
            .limit(7)
            .all()
        )
        return {
            "pregnancy_week": profile.pregnancy_week,
            "due_date": profile.due_date,
            "trend_summary": [{"label": r.recorded_at.strftime("%d %b"), "value": r.heart_rate} for r in reversed(trend)],
            "appointments_count": appointments,
        }

    def postpartum_recovery(self, current_user: User) -> dict:
        pp = self.db.query(PostpartumProfile).filter(PostpartumProfile.user_id == current_user.id).first()
        if not pp:
            raise HTTPException(status_code=404, detail="Postpartum profile not found")
        patient = self.db.query(PatientProfile).filter(PatientProfile.user_id == current_user.id).first()
        alert_count = self.db.query(func.count(Alert.id)).filter(Alert.patient_id == (patient.id if patient else None)).scalar() or 0
        return {
            "days_after_delivery": pp.days_after_delivery,
            "mood_trend": [{"label": "Week 1", "value": 65}, {"label": "Week 2", "value": 72}, {"label": "Week 3", "value": 78}],
            "alerts": alert_count,
            "follow_up_summary": "Recovery is stable. Continue hydration and monitoring.",
        }

    def doctor_summary(self, doctor_user: User) -> dict:
        patient_ids = [p.id for p in self.db.query(PatientProfile).filter(PatientProfile.assigned_doctor_id == doctor_user.id).all()]
        total_patients = len(patient_ids)
        high_risk = self.db.query(func.count(PatientProfile.id)).filter(PatientProfile.assigned_doctor_id == doctor_user.id, PatientProfile.pregnancy_week >= 34).scalar() or 0
        resolved_alerts = self.db.query(func.count(Alert.id)).filter(Alert.patient_id.in_(patient_ids), Alert.is_resolved.is_(True)).scalar() if patient_ids else 0
        prescriptions_given = self.db.query(func.count(Prescription.id)).filter(Prescription.doctor_id == doctor_user.id).scalar() or 0
        appointments_count = self.db.query(func.count(Appointment.id)).filter(Appointment.doctor_id == doctor_user.id).scalar() or 0
        return {
            "total_patients": total_patients,
            "high_risk_patients": high_risk,
            "resolved_alerts": resolved_alerts,
            "prescriptions_given": prescriptions_given,
            "appointments_count": appointments_count,
        }

    def doctor_patient_report(self, doctor_user: User, patient_id: uuid.UUID) -> dict:
        patient = self.db.get(PatientProfile, patient_id)
        if not patient:
            raise HTTPException(status_code=404, detail="Patient not found")
        if patient.assigned_doctor_id != doctor_user.id:
            raise HTTPException(status_code=403, detail="Not assigned to this patient")
        notes = self.db.query(DoctorNote).filter(DoctorNote.patient_id == patient_id).count()
        prescriptions = self.db.query(Prescription).filter(Prescription.patient_id == patient_id).count()
        alerts = self.db.query(Alert).filter(Alert.patient_id == patient_id).count()
        return {
            "patient_id": str(patient.id),
            "patient_code": patient.patient_code,
            "notes_count": notes,
            "prescriptions_count": prescriptions,
            "alerts_count": alerts,
            "pdf_url": f"/api/reports/pdf/patient/{patient.id}",
        }

    def admin_hospital_report(self) -> dict:
        now = datetime.utcnow()
        month_start = datetime(now.year, now.month, 1)
        total_patients = self.db.query(func.count(PatientProfile.id)).scalar() or 0
        total_doctors = self.db.query(func.count(User.id)).filter(User.role == UserRole.doctor).scalar() or 0
        active_devices = self.db.query(func.count(Device.id)).filter(Device.status.in_([DeviceStatus.active, DeviceStatus.assigned])).scalar() or 0
        alerts_month = self.db.query(func.count(Alert.id)).filter(Alert.created_at >= month_start).scalar() or 0
        return {
            "total_patients": total_patients,
            "total_doctors": total_doctors,
            "active_devices": active_devices,
            "alerts_this_month": alerts_month,
            "avg_response_time": 12.4,
        }

    def admin_devices_report(self) -> dict:
        assigned = self.db.query(func.count(Device.id)).filter(Device.assigned_patient_id.isnot(None)).scalar() or 0
        unassigned = self.db.query(func.count(Device.id)).filter(Device.assigned_patient_id.is_(None)).scalar() or 0
        faulty = self.db.query(func.count(Device.id)).filter(Device.status == DeviceStatus.faulty).scalar() or 0
        return {"assigned": assigned, "unassigned": unassigned, "faulty": faulty}

    def phc_village_summary(self, district: str | None = None) -> dict:
        q = self.db.query(PatientProfile)
        if district:
            q = q.filter(PatientProfile.district.ilike(district))
        rows = q.all()
        village_map: dict[str, int] = {}
        for row in rows:
            village_map[row.village or "Unknown"] = village_map.get(row.village or "Unknown", 0) + 1
        return {"villages": [{"village": k, "patients": v} for k, v in village_map.items()]}

    def render_pdf(self, title: str, data: dict) -> bytes:
        sections = [(key.replace("_", " ").title(), str(value)) for key, value in data.items()]
        return self.pdf.generate_report_pdf(title=title, sections=sections)
