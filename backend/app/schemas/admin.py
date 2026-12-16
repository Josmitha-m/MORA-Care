import re
import uuid

from pydantic import BaseModel, field_validator

PHONE_REGEX = r"^\+[1-9]\d{7,14}$"


class AdminCreateDoctorRequest(BaseModel):
    full_name: str
    phone_number: str

    @field_validator("phone_number")
    @classmethod
    def validate_phone(cls, value: str) -> str:
        if not re.match(PHONE_REGEX, value):
            raise ValueError("Invalid phone number format")
        return value


class DoctorStatusUpdateRequest(BaseModel):
    is_active: bool


class SummaryResponse(BaseModel):
    total_doctors: int
    total_patients: int
    active_devices: int
    critical_alerts: int


class DoctorDashboardSummaryResponse(BaseModel):
    total_patients: int
    high_risk_today: int
    pending_alerts: int
    appointments_today: int
