from datetime import date, datetime
from pydantic import BaseModel


class ChartPoint(BaseModel):
    label: str
    value: int | float


class PatientWeeklyReportResponse(BaseModel):
    avg_heart_rate: float | None = None
    avg_spo2: float | None = None
    avg_temp: float | None = None
    alerts_count: int
    doctor_notes_count: int
    pdf_url: str


class DoctorSummaryReportResponse(BaseModel):
    total_patients: int
    high_risk_patients: int
    resolved_alerts: int
    prescriptions_given: int
    appointments_count: int


class HospitalReportResponse(BaseModel):
    total_patients: int
    total_doctors: int
    active_devices: int
    alerts_this_month: int
    avg_response_time: float


class GenericReportResponse(BaseModel):
    data: dict
    pdf_url: str | None = None
