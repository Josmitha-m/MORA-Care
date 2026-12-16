import uuid
from datetime import date, datetime

from pydantic import BaseModel, field_validator

from app.schemas.common import ORMBaseSchema


class PatientProfileBase(BaseModel):
    user_id: uuid.UUID
    patient_code: str
    date_of_birth: date | None = None
    blood_group: str | None = None
    pregnancy_week: int | None = None
    due_date: date | None = None
    assigned_doctor_id: uuid.UUID | None = None
    emergency_contact_name: str | None = None
    emergency_contact_phone: str | None = None
    address: str | None = None
    district: str | None = None
    village: str | None = None


class PatientProfileCreate(PatientProfileBase):
    pass


class PatientProfileUpdate(BaseModel):
    pregnancy_week: int | None = None
    due_date: date | None = None
    assigned_doctor_id: uuid.UUID | None = None
    district: str | None = None
    village: str | None = None


class PatientProfileRead(PatientProfileBase, ORMBaseSchema):
    id: uuid.UUID
    created_at: datetime


class PatientCompleteProfileRequest(BaseModel):
    full_name: str
    date_of_birth: date | None = None
    blood_group: str | None = None
    pregnancy_week: int
    due_date: date
    emergency_contact_name: str
    emergency_contact_phone: str
    address: str
    district: str
    village: str

    @field_validator("pregnancy_week")
    @classmethod
    def validate_pregnancy_week(cls, value: int) -> int:
        if value < 1 or value > 42:
            raise ValueError("pregnancy_week must be between 1 and 42")
        return value

    @field_validator("due_date")
    @classmethod
    def validate_due_date(cls, value: date) -> date:
        if value <= date.today():
            raise ValueError("due_date must be a future date")
        return value


class PatientProfileResponse(ORMBaseSchema):
    id: uuid.UUID
    user_id: uuid.UUID
    patient_code: str
    full_name: str
    date_of_birth: date | None = None
    blood_group: str | None = None
    pregnancy_week: int | None = None
    due_date: date | None = None
    emergency_contact_name: str | None = None
    emergency_contact_phone: str | None = None
    address: str | None = None
    district: str | None = None
    village: str | None = None
    assigned_doctor: dict | None = None


class PatientMeUpdateRequest(BaseModel):
    full_name: str | None = None
    blood_group: str | None = None
    pregnancy_week: int | None = None
    due_date: date | None = None
    emergency_contact_name: str | None = None
    emergency_contact_phone: str | None = None
    address: str | None = None
    district: str | None = None
    village: str | None = None

    @field_validator("pregnancy_week")
    @classmethod
    def validate_week(cls, value: int | None) -> int | None:
        if value is not None and (value < 1 or value > 42):
            raise ValueError("pregnancy_week must be between 1 and 42")
        return value

    @field_validator("due_date")
    @classmethod
    def validate_due(cls, value: date | None) -> date | None:
        if value is not None and value <= date.today():
            raise ValueError("due_date must be a future date")
        return value
