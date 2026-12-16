"""module9 reports analytics

Revision ID: 20260425_0006
Revises: 20260425_0005
Create Date: 2026-04-25 01:00:00
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = "20260425_0006"
down_revision: Union[str, Sequence[str], None] = "20260425_0005"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "analytics_snapshots",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("snapshot_type", sa.String(length=80), nullable=False),
        sa.Column("data_json", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("generated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )
    op.create_index("ix_analytics_snapshots_snapshot_type", "analytics_snapshots", ["snapshot_type"], unique=False)

    op.create_table(
        "report_download_logs",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("report_type", sa.String(length=80), nullable=False),
        sa.Column("target_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("downloaded_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )
    op.create_index("ix_report_download_logs_user_id", "report_download_logs", ["user_id"], unique=False)


def downgrade() -> None:
    op.drop_index("ix_report_download_logs_user_id", table_name="report_download_logs")
    op.drop_table("report_download_logs")
    op.drop_index("ix_analytics_snapshots_snapshot_type", table_name="analytics_snapshots")
    op.drop_table("analytics_snapshots")
