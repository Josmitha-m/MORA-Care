import uuid
from datetime import datetime, timedelta, timezone

from sqlalchemy import and_, func
from sqlalchemy.orm import Session

from app.models.device_heartbeat import DeviceHeartbeat
from app.models.device_reading import DeviceReading
from app.models.entities import Alert, Device, PHCProfile, PatientProfile, User
from app.models.enums import AlertSeverity, AlertType, DeviceStatus, UserRole
from app.services.notification_service import NotificationService


class AlertEngine:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.notification_service = NotificationService(db)

    def _dedup_existing_alert(
        self,
        patient_id: uuid.UUID | None,
        device_id: uuid.UUID | None,
        alert_type: AlertType,
        window_minutes: int = 15,
    ) -> Alert | None:
        window_start = datetime.now(tz=timezone.utc) - timedelta(minutes=window_minutes)
        return (
            self.db.query(Alert)
            .filter(
                Alert.alert_type == alert_type,
                Alert.is_resolved.is_(False),
                Alert.created_at >= window_start,
                and_(Alert.patient_id == patient_id if patient_id else Alert.patient_id.is_(None)),
                and_(Alert.device_id == device_id if device_id else Alert.device_id.is_(None)),
            )
            .order_by(Alert.created_at.desc())
            .first()
        )

    def _create_alert(
        self,
        patient_id: uuid.UUID | None,
        device_id: uuid.UUID | None,
        alert_type: AlertType,
        severity: AlertSeverity,
        message: str,
        dedup_minutes: int = 15,
    ) -> Alert:
        existing = self._dedup_existing_alert(patient_id, device_id, alert_type, window_minutes=dedup_minutes)
        if existing:
            return existing
        alert = Alert(
            patient_id=patient_id,
            device_id=device_id,
            alert_type=alert_type,
            severity=severity,
            message=message,
            is_resolved=False,
        )
        self.db.add(alert)
        self.db.flush()
        self.notification_service.log_event(alert.id, "created")
        self._dispatch_alert_notifications(alert)
        return alert

    def _dispatch_alert_notifications(self, alert: Alert) -> None:
        patient = self.db.get(PatientProfile, alert.patient_id) if alert.patient_id else None
        patient_user = self.db.get(User, patient.user_id) if patient else None
        doctor_user = self.db.get(User, patient.assigned_doctor_id) if patient and patient.assigned_doctor_id else None
        phc_users = []
        if patient and patient.district:
            phc_users = (
                self.db.query(User, PHCProfile)
                .join(PHCProfile, PHCProfile.user_id == User.id)
                .filter(User.role == UserRole.phc, PHCProfile.district.ilike(patient.district))
                .all()
            )
        admin_users = self.db.query(User).filter(User.role == UserRole.admin).all()

        title = f"MORA Care Alert: {alert.alert_type.value}"
        msg_patient = f"{alert.message}"
        targets = []
        if patient_user:
            targets.append(patient_user)
        if doctor_user:
            targets.append(doctor_user)
        targets.extend([u for u, _ in phc_users])
        targets.extend(admin_users)

        for target in {user.id: user for user in targets if user}.values():
            self.notification_service.create_in_app(
                user_id=target.id,
                alert_id=alert.id,
                title=title,
                message=msg_patient,
            )

        if doctor_user:
            self.notification_service.send_sms(
                phone_number=doctor_user.phone_number,
                alert_id=alert.id,
                title=title,
                message=msg_patient,
            )
            self.notification_service.log_event(alert.id, "sms_sent")

        if patient and patient.emergency_contact_phone and alert.alert_type == AlertType.sos:
            self.notification_service.send_sms(
                phone_number=patient.emergency_contact_phone,
                alert_id=alert.id,
                title="URGENT SOS",
                message=alert.message,
            )
            self.notification_service.log_event(alert.id, "sms_sent")
            for phc_user, _ in phc_users:
                self.notification_service.send_sms(
                    phone_number=phc_user.phone_number,
                    alert_id=alert.id,
                    title="URGENT SOS",
                    message=alert.message,
                )
                self.notification_service.log_event(alert.id, "sms_sent")

    def evaluate_reading(self, reading: DeviceReading) -> list[Alert]:
        alerts: list[Alert] = []
        patient = self.db.get(PatientProfile, reading.patient_id)
        patient_name = self.db.get(User, patient.user_id).full_name if patient else "Patient"

        if reading.systolic_bp and reading.systolic_bp >= 140 or reading.diastolic_bp and reading.diastolic_bp >= 90:
            alerts.append(
                self._create_alert(
                    reading.patient_id,
                    reading.device_id,
                    AlertType.high_bp,
                    AlertSeverity.high,
                    f"{patient_name} has high BP detected.",
                )
            )

        if reading.spo2 < 94:
            severity = AlertSeverity.critical if reading.spo2 < 90 else AlertSeverity.high
            alerts.append(
                self._create_alert(
                    reading.patient_id,
                    reading.device_id,
                    AlertType.low_oxygen,
                    severity,
                    f"{patient_name} has low oxygen detected (SpO2: {reading.spo2}).",
                )
            )

        if reading.temperature >= 38.0:
            alerts.append(
                self._create_alert(
                    reading.patient_id,
                    reading.device_id,
                    AlertType.fever,
                    AlertSeverity.high,
                    f"{patient_name} has fever detected ({reading.temperature} C).",
                )
            )

        if reading.heart_rate > 120 or reading.heart_rate < 50:
            alerts.append(
                self._create_alert(
                    reading.patient_id,
                    reading.device_id,
                    AlertType.abnormal_hr,
                    AlertSeverity.high,
                    f"{patient_name} has abnormal heart rate ({reading.heart_rate}).",
                )
            )

        if reading.fetal_movement_count is not None and reading.fetal_movement_count < 10:
            alerts.append(
                self._create_alert(
                    reading.patient_id,
                    reading.device_id,
                    AlertType.low_movement,
                    AlertSeverity.medium,
                    f"{patient_name} has low fetal movement detected.",
                )
            )

        if reading.battery_level is not None and reading.battery_level < 20:
            alerts.append(
                self._create_alert(
                    reading.patient_id,
                    reading.device_id,
                    AlertType.low_battery,
                    AlertSeverity.medium,
                    "Device battery is low.",
                )
            )

        self.db.commit()
        return alerts

    def evaluate_offline_devices(self) -> int:
        now = datetime.now(tz=timezone.utc)
        threshold = now - timedelta(minutes=10)
        devices = self.db.query(Device).filter(Device.last_seen.isnot(None), Device.last_seen < threshold).all()
        created = 0
        for device in devices:
            device.status = DeviceStatus.offline
            alert = self._create_alert(
                patient_id=device.assigned_patient_id,
                device_id=device.id,
                alert_type=AlertType.device_offline,
                severity=AlertSeverity.medium,
                message=f"Device {device.device_code} appears offline.",
                dedup_minutes=30,
            )
            if alert:
                created += 1
        self.db.commit()
        return created

    def create_sos_alert(self, patient_profile: PatientProfile, message: str) -> Alert:
        patient_user = self.db.get(User, patient_profile.user_id)
        alert = self._create_alert(
            patient_id=patient_profile.id,
            device_id=None,
            alert_type=AlertType.sos,
            severity=AlertSeverity.critical,
            message=f"URGENT SOS: {patient_user.full_name} requested emergency assistance. {message}",
            dedup_minutes=5,
        )
        self.db.commit()
        return alert
