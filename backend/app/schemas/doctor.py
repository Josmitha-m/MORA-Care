import uuid
from datetime import datetime

from pydantic import BaseModel, field_validator

from app.schemas.common import ORMBaseSchema


class DoctorProfileBase(BaseModel):
    user_id: uuid.UUID
    specialization: str | None = None
    license_number: str | None = None
    hospital_name: str | None = None
    experience_years: int | None = None
    is_available: bool = True


class DoctorProfileCreate(DoctorProfileBase):
    pass


class DoctorProfileUpdate(BaseModel):
    specialization: str | None = None
    hospital_name: str | None = None
    experience_years: int | None = None
    is_available: bool | None = None


class DoctorProfileRead(DoctorProfileBase, ORMBaseSchema):
    id: uuid.UUID
    created_at: datetime


class DoctorCompleteProfileRequest(BaseModel):
    full_name: str
    specialization: str
    license_number: str
    hospital_name: str
    experience_years: int

    @field_validator("license_number")
    @classmethod
    def validate_license_number(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("license_number is required")
        return value


class AssignPatientRequest(BaseModel):
    patient_code: str


class LinkPatientByIdRequest(BaseModel):
    patient_id: str


class LinkPostpartumRequest(BaseModel):
    postpartum_id: str


class CreateDoctorNoteRequest(BaseModel):
    patient_id: uuid.UUID
    note: str
    is_private: bool = False


class CreatePrescriptionRequest(BaseModel):
    patient_id: uuid.UUID
    title: str
    medications: dict | str
    instructions: str | None = None


class DoctorCreatePatientRequest(BaseModel):
    full_name: str
    phone_number: str
    email: str | None = None
    age: int | None = None
    pregnancy_week: int | None = None
    address: str | None = None
    password: str
    confirm_password: str

    @field_validator("full_name")
    @classmethod
    def validate_name(cls, value: str) -> str:
        clean = value.strip()
        if len(clean) < 2:
            raise ValueError("full_name must be at least 2 characters")
        return clean

    @field_validator("pregnancy_week")
    @classmethod
    def validate_week(cls, value: int | None) -> int | None:
        if value is None:
            return value
        if value < 1 or value > 45:
            raise ValueError("pregnancy_week must be between 1 and 45")
        return value

    @field_validator("password")
    @classmethod
    def validate_password(cls, value: str) -> str:
        if len(value) < 8:
            raise ValueError("password must be at least 8 characters")
        return value


class AppointmentCreateRequest(BaseModel):
    patient_user_id: uuid.UUID
    scheduled_at: datetime
    notes: str | None = None


class DietSuggestionCreateRequest(BaseModel):
    patient_user_id: uuid.UUID
    diet_text: str
    meal_plan: str | None = None
    restrictions: str | None = None
    notes: str | None = None

    @field_validator("diet_text")
    @classmethod
    def validate_diet_text(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("diet_text is required")
        return value.strip()
