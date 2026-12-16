import uuid
from datetime import datetime

from pydantic import BaseModel

from app.models.enums import UserRole
from app.schemas.common import ORMBaseSchema


class UserBase(BaseModel):
    full_name: str
    phone_number: str
    role: UserRole
    unique_id: str | None = None
    is_active: bool = True
    is_verified: bool = False
    profile_completed: bool = False


class UserCreate(UserBase):
    pass


class UserUpdate(BaseModel):
    full_name: str | None = None
    role: UserRole | None = None
    is_active: bool | None = None
    is_verified: bool | None = None
    profile_completed: bool | None = None


class UserRead(UserBase, ORMBaseSchema):
    id: uuid.UUID
    created_at: datetime
    updated_at: datetime
