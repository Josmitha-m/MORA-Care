import uuid

from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import require_role
from app.models.entities import User
from app.models.enums import UserRole
from app.schemas.device import (
    DeviceAssignRequest,
    DeviceDataIngestionRequest,
    DeviceHeartbeatRequest,
    DeviceRegisterRequest,
    DeviceStatusUpdateRequest,
    DeviceUnassignRequest,
)
from app.services.device_service import DeviceService

router = APIRouter(prefix="/device", tags=["module7-device"])


@router.post("/register")
def register_device(
    payload: DeviceRegisterRequest,
    _: User = Depends(require_role(UserRole.admin)),
    db: Session = Depends(get_db),
) -> dict:
    service = DeviceService(db)
    device = service.register_device(payload.device_code, payload.firmware_version)
    return {"message": "Device registered", "device_id": str(device.id), "secret_key": device.device_secret_key}


@router.get("/list")
def list_devices(_: User = Depends(require_role(UserRole.admin)), db: Session = Depends(get_db)) -> dict:
    service = DeviceService(db)
    devices = service.list_devices()
    items = [
        {
            "id": str(d.id),
            "device_code": d.device_code,
            "assigned_patient_id": str(d.assigned_patient_id) if d.assigned_patient_id else None,
            "battery_level": d.battery_level,
            "firmware_version": d.firmware_version,
            "status": d.status.value,
            "last_seen": d.last_seen,
        }
        for d in devices
    ]
    return {"items": items, "count": len(items)}


@router.post("/assign")
def assign_device(
    payload: DeviceAssignRequest,
    _: User = Depends(require_role(UserRole.admin)),
    db: Session = Depends(get_db),
) -> dict:
    service = DeviceService(db)
    device = service.assign_device(payload.device_id, payload.patient_id)
    return {"message": "Device assigned", "device_id": str(device.id)}


@router.post("/unassign")
def unassign_device(
    payload: DeviceUnassignRequest,
    _: User = Depends(require_role(UserRole.admin)),
    db: Session = Depends(get_db),
) -> dict:
    service = DeviceService(db)
    device = service.unassign_device(payload.device_id)
    return {"message": "Device unassigned", "device_id": str(device.id)}


@router.post("/heartbeat")
def heartbeat(payload: DeviceHeartbeatRequest, request: Request, db: Session = Depends(get_db)) -> dict:
    service = DeviceService(db)
    ip_address = request.client.host if request.client else None
    hb = service.heartbeat(
        device_code=payload.device_code,
        secret_key=payload.secret_key,
        battery_level=payload.battery_level,
        firmware_version=payload.firmware_version,
        ip_address=ip_address,
    )
    return {"message": "Heartbeat recorded", "heartbeat_id": str(hb.id), "status": hb.status}


@router.post("/data")
def ingest_data(payload: DeviceDataIngestionRequest, db: Session = Depends(get_db)) -> dict:
    service = DeviceService(db)
    reading = service.ingest_data(payload)
    return {"message": "Reading stored", "reading_id": str(reading.id)}


@router.get("/{device_id}")
def get_device(
    device_id: uuid.UUID,
    _: User = Depends(require_role(UserRole.admin)),
    db: Session = Depends(get_db),
) -> dict:
    service = DeviceService(db)
    device = service.get_device(device_id)
    return {
        "id": str(device.id),
        "device_code": device.device_code,
        "status": device.status.value,
        "assigned_patient_id": str(device.assigned_patient_id) if device.assigned_patient_id else None,
        "firmware_version": device.firmware_version,
        "battery_level": device.battery_level,
        "last_seen": device.last_seen,
        "last_sync_at": device.last_sync_at,
    }


@router.put("/{device_id}/status")
def update_device_status(
    device_id: uuid.UUID,
    payload: DeviceStatusUpdateRequest,
    _: User = Depends(require_role(UserRole.admin)),
    db: Session = Depends(get_db),
) -> dict:
    service = DeviceService(db)
    device = service.update_status(device_id, payload.status)
    return {"message": "Device status updated", "status": device.status.value}
