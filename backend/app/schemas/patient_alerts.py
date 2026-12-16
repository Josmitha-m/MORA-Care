import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict


class EmergencyContactOut(BaseModel):
    name: str
    phone_number: str


class EmergencyContactResponse(BaseModel):
    item: EmergencyContactOut | None


class AlertLogOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    patient_user_id: uuid.UUID
    doctor_user_id: uuid.UUID | None
    trigger_type: str
    level: str
    message: str
    sms_sent: bool
    doctor_notified: bool
    created_at: datetime


class AlertHistoryResponse(BaseModel):
    items: list[AlertLogOut]
