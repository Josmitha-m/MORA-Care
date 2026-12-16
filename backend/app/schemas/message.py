import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class SendMessageRequest(BaseModel):
    body: str = Field(min_length=1, max_length=4000)


class MessageItem(BaseModel):
    id: uuid.UUID
    doctor_id: uuid.UUID
    patient_id: uuid.UUID
    sender_id: uuid.UUID
    body: str
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)


class MessageThreadItem(BaseModel):
    patient_user_id: uuid.UUID
    patient_name: str
    patient_code: str | None = None


class MessageListResponse(BaseModel):
    items: list[MessageItem]


class SendMessageResponse(BaseModel):
    message: str
    item: MessageItem
