import uuid
from datetime import date, datetime

from pydantic import BaseModel

from app.schemas.common import ORMBaseSchema


class PostpartumProfileBase(BaseModel):
    user_id: uuid.UUID
    delivery_date: date | None = None
    days_after_delivery: int | None = None
    recovery_status: str | None = None
    assigned_doctor_id: uuid.UUID | None = None


class PostpartumProfileCreate(PostpartumProfileBase):
    pass


class PostpartumProfileUpdate(BaseModel):
    days_after_delivery: int | None = None
    recovery_status: str | None = None
    assigned_doctor_id: uuid.UUID | None = None


class PostpartumProfileRead(PostpartumProfileBase, ORMBaseSchema):
    id: uuid.UUID
    created_at: datetime
