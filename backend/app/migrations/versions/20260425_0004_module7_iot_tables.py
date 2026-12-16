"""module7 iot tables

Revision ID: 20260425_0004
Revises: 20260425_0003
Create Date: 2026-04-25 00:30:00
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = "20260425_0004"
down_revision: Union[str, Sequence[str], None] = "20260425_0003"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("devices", sa.Column("device_secret_key", sa.String(length=128), nullable=True))
    op.add_column("devices", sa.Column("last_sync_at", sa.DateTime(timezone=True), nullable=True))

    op.create_table(
        "device_readings",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("device_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("devices.id"), nullable=False),
        sa.Column("patient_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("patient_profiles.id"), nullable=False),
        sa.Column("heart_rate", sa.Integer(), nullable=False),
        sa.Column("spo2", sa.Integer(), nullable=False),
        sa.Column("temperature", sa.Float(), nullable=False),
        sa.Column("systolic_bp", sa.Integer(), nullable=True),
        sa.Column("diastolic_bp", sa.Integer(), nullable=True),
        sa.Column("bp_status", sa.String(length=50), nullable=True),
        sa.Column("fetal_movement_count", sa.Integer(), nullable=True),
        sa.Column("signal_strength", sa.Integer(), nullable=True),
        sa.Column("battery_level", sa.Integer(), nullable=True),
        sa.Column("recorded_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )
    op.create_index("ix_device_readings_device_id", "device_readings", ["device_id"], unique=False)
    op.create_index("ix_device_readings_patient_id", "device_readings", ["patient_id"], unique=False)
    op.create_index("ix_device_readings_recorded_at", "device_readings", ["recorded_at"], unique=False)

    op.create_table(
        "device_heartbeats",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("device_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("devices.id"), nullable=False),
        sa.Column("status", sa.String(length=20), nullable=False),
        sa.Column("ip_address", sa.String(length=64), nullable=True),
        sa.Column("firmware_version", sa.String(length=50), nullable=True),
        sa.Column("battery_level", sa.Integer(), nullable=True),
        sa.Column("last_ping_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_device_heartbeats_device_id", "device_heartbeats", ["device_id"], unique=False)

    op.create_table(
        "device_assignment_history",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("device_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("devices.id"), nullable=False),
        sa.Column("patient_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("patient_profiles.id"), nullable=False),
        sa.Column("assigned_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("unassigned_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index("ix_device_assignment_history_device_id", "device_assignment_history", ["device_id"], unique=False)
    op.create_index("ix_device_assignment_history_patient_id", "device_assignment_history", ["patient_id"], unique=False)


def downgrade() -> None:
    op.drop_index("ix_device_assignment_history_patient_id", table_name="device_assignment_history")
    op.drop_index("ix_device_assignment_history_device_id", table_name="device_assignment_history")
    op.drop_table("device_assignment_history")
    op.drop_index("ix_device_heartbeats_device_id", table_name="device_heartbeats")
    op.drop_table("device_heartbeats")
    op.drop_index("ix_device_readings_recorded_at", table_name="device_readings")
    op.drop_index("ix_device_readings_patient_id", table_name="device_readings")
    op.drop_index("ix_device_readings_device_id", table_name="device_readings")
    op.drop_table("device_readings")
    op.drop_column("devices", "last_sync_at")
    op.drop_column("devices", "device_secret_key")
