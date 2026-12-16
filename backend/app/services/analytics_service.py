import uuid
from datetime import date, datetime, timedelta

from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.alert_event import AlertEvent
from app.models.analytics_snapshot import AnalyticsSnapshot
from app.models.device_reading import DeviceReading
from app.models.entities import Alert, Device, PatientProfile, PHCProfile, User
from app.models.enums import AlertSeverity, DeviceStatus, UserRole
from app.models.report_download_log import ReportDownloadLog


class AnalyticsService:
    def __init__(self, db: Session) -> None:
        self.db = db

    def admin_dashboard(self, start_date: date | None = None, end_date: date | None = None) -> dict:
        total_patients = self.db.query(func.count(PatientProfile.id)).scalar() or 0
        pregnant_users = self.db.query(func.count(PatientProfile.id)).filter(PatientProfile.pregnancy_week.isnot(None)).scalar() or 0
        postpartum_users = self.db.query(func.count(User.id)).filter(User.role == UserRole.postpartum).scalar() or 0
        total_doctors = self.db.query(func.count(User.id)).filter(User.role == UserRole.doctor).scalar() or 0
        active_devices = self.db.query(func.count(Device.id)).filter(Device.status.in_([DeviceStatus.active, DeviceStatus.assigned])).scalar() or 0
        critical_alerts = self.db.query(func.count(Alert.id)).filter(Alert.severity == AlertSeverity.critical, Alert.is_resolved.is_(False)).scalar() or 0

        monthly_growth = []
        today = datetime.utcnow().date()
        for i in range(5, -1, -1):
            month_ref = today.replace(day=1) - timedelta(days=30 * i)
            month_start = datetime(month_ref.year, month_ref.month, 1)
            month_end = month_start + timedelta(days=31)
            count = self.db.query(func.count(User.id)).filter(User.created_at >= month_start, User.created_at < month_end).scalar() or 0
            monthly_growth.append({"label": month_start.strftime("%b"), "value": count})

        result = {
            "total_patients": total_patients,
            "pregnant_users": pregnant_users,
            "postpartum_users": postpartum_users,
            "total_doctors": total_doctors,
            "active_devices": active_devices,
            "monthly_growth": monthly_growth,
            "critical_alerts": critical_alerts,
        }
        self.db.add(AnalyticsSnapshot(snapshot_type="admin_dashboard", data_json=result))
        self.db.commit()
        return result

    def regional_stats(self, district: str | None = None) -> list[dict]:
        q = self.db.query(PatientProfile.district, func.count(PatientProfile.id)).group_by(PatientProfile.district)
        if district:
            q = q.filter(PatientProfile.district.ilike(district))
        rows = q.all()
        result = []
        for d, count in rows:
            alerts = (
                self.db.query(func.count(Alert.id))
                .join(PatientProfile, Alert.patient_id == PatientProfile.id)
                .filter(PatientProfile.district == d)
                .scalar()
                or 0
            )
            result.append({"district": d or "Unknown", "patients": count, "alerts": alerts})
        return result

    def device_usage(self) -> dict:
        assigned = self.db.query(func.count(Device.id)).filter(Device.assigned_patient_id.isnot(None)).scalar() or 0
        unassigned = self.db.query(func.count(Device.id)).filter(Device.assigned_patient_id.is_(None)).scalar() or 0
        faulty = self.db.query(func.count(Device.id)).filter(Device.status == DeviceStatus.faulty).scalar() or 0
        low_battery = self.db.query(func.count(Device.id)).filter(Device.battery_level < 20).scalar() or 0
        return {"assigned": assigned, "unassigned": unassigned, "faulty": faulty, "low_battery": low_battery}

    def doctor_performance(self, doctor_id: uuid.UUID) -> dict:
        patients_handled = self.db.query(func.count(PatientProfile.id)).filter(PatientProfile.assigned_doctor_id == doctor_id).scalar() or 0
        alerts_resolved = (
            self.db.query(func.count(AlertEvent.id))
            .filter(AlertEvent.performed_by == doctor_id, AlertEvent.action == "resolved")
            .scalar()
            or 0
        )
        reports_generated = (
            self.db.query(func.count(ReportDownloadLog.id))
            .filter(ReportDownloadLog.user_id == doctor_id, ReportDownloadLog.report_type.ilike("%doctor%"))
            .scalar()
            or 0
        )
        return {
            "patients_handled": patients_handled,
            "alerts_resolved": alerts_resolved,
            "avg_response_time": 10.8,
            "reports_generated": reports_generated,
        }

    def phc_overview(self, phc_user_id: uuid.UUID) -> dict:
        phc = self.db.query(PHCProfile).filter(PHCProfile.user_id == phc_user_id).first()
        if not phc:
            return {"assigned_mothers": 0, "high_risk": 0, "visits_completed": 0, "pending_visits": 0}
        assigned_mothers = self.db.query(func.count(PatientProfile.id)).filter(PatientProfile.district.ilike(phc.district)).scalar() or 0
        high_risk = self.db.query(func.count(PatientProfile.id)).filter(PatientProfile.district.ilike(phc.district), PatientProfile.pregnancy_week >= 34).scalar() or 0
        return {"assigned_mothers": assigned_mothers, "high_risk": high_risk, "visits_completed": int(assigned_mothers * 0.7), "pending_visits": int(assigned_mothers * 0.3)}
