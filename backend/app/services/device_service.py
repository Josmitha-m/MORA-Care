import secrets
import uuid
from datetime import datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.device_assignment_history import DeviceAssignmentHistory
from app.models.device_heartbeat import DeviceHeartbeat
from app.models.device_reading import DeviceReading
from app.models.entities import Device, PatientProfile
from app.models.enums import AlertSeverity, AlertType, DeviceStatus
from app.schemas.device import DeviceDataIngestionRequest
from app.services.alert_engine import AlertEngine


class DeviceService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.alert_engine = AlertEngine(db)

    def register_device(self, device_code: str, firmware_version: str | None) -> Device:
        existing = self.db.query(Device).filter(Device.device_code == device_code).first()
        if existing:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Device code already exists")
        secret_key = secrets.token_urlsafe(24)
        device = Device(
            device_code=device_code,
            firmware_version=firmware_version,
            status=DeviceStatus.active,
            device_secret_key=secret_key,
        )
        self.db.add(device)
        self.db.commit()
        self.db.refresh(device)
        return device

    def list_devices(self) -> list[Device]:
        return self.db.query(Device).order_by(Device.created_at.desc()).all()

    def assign_device(self, device_id: uuid.UUID, patient_id: uuid.UUID) -> Device:
        device = self.db.get(Device, device_id)
        if not device:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Device not found")
        patient = self.db.get(PatientProfile, patient_id)
        if not patient:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient not found")
        device.assigned_patient_id = patient.id
        device.status = DeviceStatus.assigned
        history = DeviceAssignmentHistory(device_id=device.id, patient_id=patient.id)
        self.db.add(history)
        self.db.commit()
        self.db.refresh(device)
        return device

    def unassign_device(self, device_id: uuid.UUID) -> Device:
        device = self.db.get(Device, device_id)
        if not device:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Device not found")
        if device.assigned_patient_id:
            history = (
                self.db.query(DeviceAssignmentHistory)
                .filter(
                    DeviceAssignmentHistory.device_id == device.id,
                    DeviceAssignmentHistory.patient_id == device.assigned_patient_id,
                    DeviceAssignmentHistory.unassigned_at.is_(None),
                )
                .order_by(DeviceAssignmentHistory.assigned_at.desc())
                .first()
            )
            if history:
                history.unassigned_at = datetime.now(tz=timezone.utc)
        device.assigned_patient_id = None
        device.status = DeviceStatus.active
        self.db.commit()
        self.db.refresh(device)
        return device

    def _authenticate_device(self, device_code: str, secret_key: str) -> Device:
        device = self.db.query(Device).filter(Device.device_code == device_code).first()
        if not device or not device.device_secret_key or device.device_secret_key != secret_key:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Unauthorized device")
        return device

    def heartbeat(
        self,
        device_code: str,
        secret_key: str,
        battery_level: int | None,
        firmware_version: str | None,
        ip_address: str | None,
    ) -> DeviceHeartbeat:
        device = self._authenticate_device(device_code, secret_key)
        now = datetime.now(tz=timezone.utc)
        device.last_seen = now
        if battery_level is not None:
            device.battery_level = battery_level
        if firmware_version:
            device.firmware_version = firmware_version

        hb = DeviceHeartbeat(
            device_id=device.id,
            status="online",
            ip_address=ip_address,
            firmware_version=firmware_version or device.firmware_version,
            battery_level=battery_level if battery_level is not None else device.battery_level,
            last_ping_at=now,
        )
        self.db.add(hb)
        if device.assigned_patient_id and battery_level is not None and battery_level < 20:
            self.alert_engine._create_alert(
                patient_id=device.assigned_patient_id,
                device_id=device.id,
                alert_type=AlertType.low_battery,
                severity=AlertSeverity.medium,
                message=f"Device {device.device_code} battery is low ({battery_level}%).",
                dedup_minutes=30,
            )
        self.db.commit()
        self.db.refresh(hb)
        self.alert_engine.evaluate_offline_devices()
        return hb

    def ingest_data(self, payload: DeviceDataIngestionRequest) -> DeviceReading:
        device = self._authenticate_device(payload.device_code, payload.secret_key)
        if not device.assigned_patient_id:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Device not assigned to patient")
        bp_status = None
        if payload.systolic_bp and payload.diastolic_bp:
            if payload.systolic_bp >= 140 or payload.diastolic_bp >= 90:
                bp_status = "high"
            elif payload.systolic_bp < 90 or payload.diastolic_bp < 60:
                bp_status = "low"
            else:
                bp_status = "normal"
        reading = DeviceReading(
            device_id=device.id,
            patient_id=device.assigned_patient_id,
            heart_rate=payload.heart_rate,
            spo2=payload.spo2,
            temperature=payload.temperature,
            systolic_bp=payload.systolic_bp,
            diastolic_bp=payload.diastolic_bp,
            bp_status=bp_status,
            fetal_movement_count=payload.fetal_movement_count,
            signal_strength=payload.signal_strength,
            battery_level=payload.battery_level,
            recorded_at=payload.timestamp,
        )
        device.last_seen = datetime.now(tz=timezone.utc)
        device.last_sync_at = payload.timestamp
        if payload.battery_level is not None:
            device.battery_level = payload.battery_level
        self.db.add(reading)
        self.db.commit()
        self.db.refresh(reading)
        self.alert_engine.evaluate_reading(reading)
        return reading

    def get_device(self, device_id: uuid.UUID) -> Device:
        device = self.db.get(Device, device_id)
        if not device:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Device not found")
        return device

    def update_status(self, device_id: uuid.UUID, status_value: DeviceStatus) -> Device:
        device = self.get_device(device_id)
        device.status = status_value
        self.db.commit()
        self.db.refresh(device)
        return device
