from datetime import datetime
from typing import Any

from pydantic import BaseModel


class TrendPoint(BaseModel):
    time: str
    value: float | int


class PatientMonitoringResponse(BaseModel):
    latest: dict[str, Any] | None
    trends: list[TrendPoint]
    today_averages: dict[str, Any]
    last_sync_time: datetime | None
    battery_level: int | None
    device_connected: bool
