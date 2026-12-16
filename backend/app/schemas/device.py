import uuid
from datetime import datetime

from pydantic import BaseModel, field_validator

from app.models.enums import DeviceStatus
from app.schemas.common import ORMBaseSchema


class DeviceBase(BaseModel):
    device_code: str
    firmware_version: str | None = None
    battery_level: int | None = None
    status: DeviceStatus
    assigned_patient_id: uuid.UUID | None = None
    last_seen: datetime | None = None


class DeviceCreate(DeviceBase):
    pass


class DeviceUpdate(BaseModel):
    firmware_version: str | None = None
    battery_level: int | None = None
    status: DeviceStatus | None = None
    assigned_patient_id: uuid.UUID | None = None
    last_seen: datetime | None = None


class DeviceRead(DeviceBase, ORMBaseSchema):
    id: uuid.UUID
    created_at: datetime
    updated_at: datetime


class DeviceRegisterRequest(BaseModel):
    device_code: str
    firmware_version: str | None = None


class DeviceAssignRequest(BaseModel):
    device_id: uuid.UUID
    patient_id: uuid.UUID


class DeviceUnassignRequest(BaseModel):
    device_id: uuid.UUID


class DeviceHeartbeatRequest(BaseModel):
    device_code: str
    secret_key: str
    battery_level: int | None = None
    firmware_version: str | None = None

    @field_validator("battery_level")
    @classmethod
    def validate_battery(cls, value: int | None) -> int | None:
        if value is not None and (value < 0 or value > 100):
            raise ValueError("battery_level must be between 0 and 100")
        return value


class DeviceDataIngestionRequest(BaseModel):
    device_code: str
    secret_key: str
    heart_rate: int
    spo2: int
    temperature: float
    systolic_bp: int | None = None
    diastolic_bp: int | None = None
    fetal_movement_count: int | None = None
    battery_level: int | None = None
    signal_strength: int | None = None
    timestamp: datetime

    @field_validator("heart_rate")
    @classmethod
    def validate_hr(cls, value: int) -> int:
        if value < 30 or value > 220:
            raise ValueError("heart_rate must be between 30 and 220")
        return value

    @field_validator("spo2")
    @classmethod
    def validate_spo2(cls, value: int) -> int:
        if value < 50 or value > 100:
            raise ValueError("spo2 must be between 50 and 100")
        return value

    @field_validator("temperature")
    @classmethod
    def validate_temp(cls, value: float) -> float:
        if value < 30 or value > 45:
            raise ValueError("temperature must be between 30 and 45")
        return value

    @field_validator("battery_level")
    @classmethod
    def validate_battery_level(cls, value: int | None) -> int | None:
        if value is not None and (value < 0 or value > 100):
            raise ValueError("battery_level must be between 0 and 100")
        return value


class DeviceStatusUpdateRequest(BaseModel):
    status: DeviceStatus
