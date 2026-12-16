import uuid
from datetime import date, datetime, timedelta, timezone

from fastapi import HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.device_heartbeat import DeviceHeartbeat
from app.models.device_reading import DeviceReading
from app.models.entities import Device, PatientProfile, User
from app.models.enums import DeviceStatus, UserRole


class MonitoringService:
    def __init__(self, db: Session) -> None:
        self.db = db

    def _latest_reading_for_patient(self, patient_id: uuid.UUID) -> DeviceReading | None:
        return (
            self.db.query(DeviceReading)
            .filter(DeviceReading.patient_id == patient_id)
            .order_by(DeviceReading.recorded_at.desc())
            .first()
        )

    def patient_me(self, current_user: User) -> dict:
        profile = self.db.query(PatientProfile).filter(PatientProfile.user_id == current_user.id).first()
        if not profile:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient profile not found")
        return self.patient_metrics(profile.id)

    def patient_metrics(self, patient_id: uuid.UUID) -> dict:
        latest = self._latest_reading_for_patient(patient_id)
        today_start = datetime.combine(date.today(), datetime.min.time()).replace(tzinfo=timezone.utc)
        readings_today = self.db.query(DeviceReading).filter(
            DeviceReading.patient_id == patient_id,
            DeviceReading.recorded_at >= today_start,
        )
        avg_hr = readings_today.with_entities(func.avg(DeviceReading.heart_rate)).scalar()
        avg_spo2 = readings_today.with_entities(func.avg(DeviceReading.spo2)).scalar()
        avg_temp = readings_today.with_entities(func.avg(DeviceReading.temperature)).scalar()

        trend_rows = (
            self.db.query(DeviceReading)
            .filter(DeviceReading.patient_id == patient_id)
            .order_by(DeviceReading.recorded_at.desc())
            .limit(24)
            .all()
        )
        trends = [
            {"time": row.recorded_at.strftime("%H:%M"), "value": row.heart_rate}
            for row in reversed(trend_rows)
        ]

        device = self.db.query(Device).filter(Device.assigned_patient_id == patient_id).first()
        connected = bool(device and device.last_seen and device.last_seen >= datetime.now(tz=timezone.utc) - timedelta(minutes=10))
        return {
            "latest": {
                "heart_rate": latest.heart_rate,
                "spo2": latest.spo2,
                "temperature": latest.temperature,
                "systolic_bp": latest.systolic_bp,
                "diastolic_bp": latest.diastolic_bp,
                "fetal_movement_count": latest.fetal_movement_count,
            }
            if latest
            else None,
            "trends": trends,
            "today_averages": {
                "heart_rate": round(avg_hr, 2) if avg_hr else None,
                "spo2": round(avg_spo2, 2) if avg_spo2 else None,
                "temperature": round(avg_temp, 2) if avg_temp else None,
            },
            "last_sync_time": device.last_sync_at if device else None,
            "battery_level": device.battery_level if device else None,
            "device_connected": connected,
        }

    def doctor_dashboard(self, doctor_user: User) -> dict:
        profiles = self.db.query(PatientProfile).filter(PatientProfile.assigned_doctor_id == doctor_user.id).all()
        items = []
        for profile in profiles:
            patient_user = self.db.get(User, profile.user_id)
            latest = self._latest_reading_for_patient(profile.id)
            risk = "critical" if latest and (latest.spo2 < 92 or latest.heart_rate > 120) else "stable"
            items.append(
                {
                    "name": patient_user.full_name if patient_user else None,
                    "patient_code": profile.patient_code,
                    "latest_hr": latest.heart_rate if latest else None,
                    "latest_spo2": latest.spo2 if latest else None,
                    "temp": latest.temperature if latest else None,
                    "risk_status": risk,
                    "last_sync": latest.recorded_at if latest else None,
                }
            )
        return {"items": items, "count": len(items)}

    def admin_overview(self) -> dict:
        now = datetime.now(tz=timezone.utc)
        five_min = now - timedelta(minutes=5)
        ten_min = now - timedelta(minutes=10)
        active_devices = self.db.query(func.count(Device.id)).filter(Device.status.in_([DeviceStatus.active, DeviceStatus.assigned])).scalar() or 0
        latest_hb_subq = (
            self.db.query(
                DeviceHeartbeat.device_id,
                func.max(DeviceHeartbeat.last_ping_at).label("last_ping"),
            )
            .group_by(DeviceHeartbeat.device_id)
            .subquery()
        )
        online_devices = (
            self.db.query(func.count(latest_hb_subq.c.device_id))
            .filter(latest_hb_subq.c.last_ping >= five_min)
            .scalar()
            or 0
        )
        offline_devices = (
            self.db.query(func.count(latest_hb_subq.c.device_id))
            .filter(latest_hb_subq.c.last_ping < ten_min)
            .scalar()
            or 0
        )
        low_battery = self.db.query(func.count(Device.id)).filter(Device.battery_level < 20).scalar() or 0
        readings_today = (
            self.db.query(func.count(DeviceReading.id))
            .filter(func.date(DeviceReading.recorded_at) == date.today())
            .scalar()
            or 0
        )
        return {
            "active_devices": active_devices,
            "online_devices": online_devices,
            "offline_devices": offline_devices,
            "low_battery_devices": low_battery,
            "total_readings_today": readings_today,
        }

    def metric_history(self, patient_id: uuid.UUID, days: int, metric: str) -> list[dict]:
        allowed_metrics = {"heart_rate", "spo2", "temperature", "battery_level", "fetal_movement_count"}
        if metric not in allowed_metrics:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Invalid metric: {metric}")
        start_time = datetime.now(tz=timezone.utc) - timedelta(days=days)
        rows = (
            self.db.query(DeviceReading)
            .filter(DeviceReading.patient_id == patient_id, DeviceReading.recorded_at >= start_time)
            .order_by(DeviceReading.recorded_at.asc())
            .all()
        )
        return [{"time": row.recorded_at.isoformat(), "value": getattr(row, metric)} for row in rows]
