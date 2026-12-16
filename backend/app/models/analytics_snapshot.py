from datetime import datetime

from sqlalchemy import DateTime, String, func
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.models.mixins import UUIDPrimaryKeyMixin


class AnalyticsSnapshot(Base, UUIDPrimaryKeyMixin):
    __tablename__ = "analytics_snapshots"

    snapshot_type: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    data_json: Mapped[dict] = mapped_column(JSONB, nullable=False)
    generated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())
