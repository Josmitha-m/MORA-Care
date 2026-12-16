"""repair missing alerts tables and columns

Revision ID: 20260427_0012
Revises: 20260427_0011
Create Date: 2026-04-27 22:59:00
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "20260427_0012"
down_revision: Union[str, Sequence[str], None] = "20260427_0011"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _has_table(table_name: str) -> bool:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    return inspector.has_table(table_name)


def _has_column(table_name: str, column_name: str) -> bool:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    columns = [col["name"] for col in inspector.get_columns(table_name)]
    return column_name in columns


def _has_index(table_name: str, index_name: str) -> bool:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    indexes = [idx["name"] for idx in inspector.get_indexes(table_name)]
    return index_name in indexes


def upgrade() -> None:
    if not _has_table("emergency_contacts"):
        op.create_table(
            "emergency_contacts",
            sa.Column("patient_user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id"), nullable=False),
            sa.Column("name", sa.String(length=150), nullable=False),
            sa.Column("phone_number", sa.String(length=30), nullable=False),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
            sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
            sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
            sa.PrimaryKeyConstraint("id"),
            sa.UniqueConstraint("patient_user_id"),
        )
    if not _has_index("emergency_contacts", "ix_emergency_contacts_patient_user_id"):
        op.create_index("ix_emergency_contacts_patient_user_id", "emergency_contacts", ["patient_user_id"], unique=True)

    if not _has_table("alert_logs"):
        op.create_table(
            "alert_logs",
            sa.Column("patient_user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id"), nullable=False),
            sa.Column("doctor_user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id"), nullable=True),
            sa.Column("trigger_type", sa.String(length=40), nullable=False),
            sa.Column("level", sa.String(length=20), nullable=False),
            sa.Column("message", sa.Text(), nullable=False),
            sa.Column("sms_sent", sa.Boolean(), nullable=False, server_default=sa.false()),
            sa.Column("doctor_notified", sa.Boolean(), nullable=False, server_default=sa.false()),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
            sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
            sa.PrimaryKeyConstraint("id"),
        )
    else:
        if not _has_column("alert_logs", "sms_sent"):
            op.add_column("alert_logs", sa.Column("sms_sent", sa.Boolean(), nullable=False, server_default=sa.false()))
        if not _has_column("alert_logs", "doctor_notified"):
            op.add_column("alert_logs", sa.Column("doctor_notified", sa.Boolean(), nullable=False, server_default=sa.false()))

    if not _has_index("alert_logs", "ix_alert_logs_patient_user_id"):
        op.create_index("ix_alert_logs_patient_user_id", "alert_logs", ["patient_user_id"], unique=False)
    if not _has_index("alert_logs", "ix_alert_logs_doctor_user_id"):
        op.create_index("ix_alert_logs_doctor_user_id", "alert_logs", ["doctor_user_id"], unique=False)
    if not _has_index("alert_logs", "ix_alert_logs_created_at_desc"):
        op.execute("CREATE INDEX ix_alert_logs_created_at_desc ON alert_logs (created_at DESC)")


def downgrade() -> None:
    if _has_index("alert_logs", "ix_alert_logs_created_at_desc"):
        op.drop_index("ix_alert_logs_created_at_desc", table_name="alert_logs")
    # Keep tables/columns on downgrade to avoid data loss in production repairs.
