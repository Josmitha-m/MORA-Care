from pydantic import BaseModel


class AdminDashboardAnalyticsResponse(BaseModel):
    total_patients: int
    pregnant_users: int
    postpartum_users: int
    total_doctors: int
    active_devices: int
    monthly_growth: list[dict]
    critical_alerts: int


class RegionalStat(BaseModel):
    district: str
    patients: int
    alerts: int
