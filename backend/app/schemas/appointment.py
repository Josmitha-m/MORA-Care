import uuid
from datetime import datetime

from pydantic import BaseModel

from app.schemas.common import ORMBaseSchema


class AppointmentBase(BaseModel):
    patient_id: uuid.UUID
    doctor_id: uuid.UUID
    scheduled_at: datetime
    status: str = "scheduled"
    notes: str | None = None


class AppointmentCreate(AppointmentBase):
    pass


class AppointmentUpdate(BaseModel):
    scheduled_at: datetime | None = None
    status: str | None = None
    notes: str | None = None


class AppointmentRead(AppointmentBase, ORMBaseSchema):
    id: uuid.UUID
