import uuid
from datetime import datetime

from pydantic import BaseModel

from app.models.enums import AlertSeverity, AlertType
from app.schemas.common import ORMBaseSchema


class AlertBase(BaseModel):
    patient_id: uuid.UUID | None = None
    device_id: uuid.UUID | None = None
    alert_type: AlertType
    severity: AlertSeverity
    message: str
    is_resolved: bool = False


class AlertCreate(AlertBase):
    pass


class AlertUpdate(BaseModel):
    severity: AlertSeverity | None = None
    message: str | None = None
    is_resolved: bool | None = None
    resolved_at: datetime | None = None


class AlertRead(AlertBase, ORMBaseSchema):
    id: uuid.UUID
    created_at: datetime
    resolved_at: datetime | None = None


class AlertResolveRequest(BaseModel):
    resolution_note: str


class AlertEscalateRequest(BaseModel):
    note: str | None = None
