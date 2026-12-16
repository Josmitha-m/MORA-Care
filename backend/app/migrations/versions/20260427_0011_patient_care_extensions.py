"""patient care extensions

Revision ID: 20260427_0011
Revises: 20260426_0010
Create Date: 2026-04-27 15:45:00
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "20260427_0011"
down_revision: Union[str, Sequence[str], None] = "20260426_0010"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "connected_devices",
        sa.Column("patient_user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("device_id", sa.String(length=100), nullable=False),
        sa.Column("device_name", sa.String(length=120), nullable=False),
        sa.Column("battery", sa.Integer(), nullable=True),
        sa.Column("connected_status", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("last_sync", sa.DateTime(timezone=True), nullable=True),
        sa.Column("firmware_version", sa.String(length=60), nullable=True),
        sa.Column("mode", sa.String(length=30), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("patient_user_id"),
    )
    op.create_index(op.f("ix_connected_devices_patient_user_id"), "connected_devices", ["patient_user_id"], unique=True)

    op.create_table(
        "patient_health_profiles",
        sa.Column("patient_user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("pregnancy_week", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("due_date", sa.Date(), nullable=True),
        sa.Column("water_goal_ml", sa.Integer(), nullable=False, server_default="2500"),
        sa.Column("steps_goal", sa.Integer(), nullable=False, server_default="6000"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("patient_user_id"),
    )
    op.create_index(op.f("ix_patient_health_profiles_patient_user_id"), "patient_health_profiles", ["patient_user_id"], unique=True)

    op.create_table(
        "reminders",
        sa.Column("patient_user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("medicine_name", sa.String(length=150), nullable=False),
        sa.Column("dosage", sa.String(length=80), nullable=True),
        sa.Column("time_of_day", sa.Time(), nullable=False),
        sa.Column("repeat_daily", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("is_completed", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_reminders_patient_user_id"), "reminders", ["patient_user_id"], unique=False)

    op.create_table(
        "diet_suggestions",
        sa.Column("patient_user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("doctor_user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("diet_text", sa.Text(), nullable=False),
        sa.Column("meal_plan", sa.Text(), nullable=True),
        sa.Column("restrictions", sa.Text(), nullable=True),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_diet_suggestions_patient_user_id"), "diet_suggestions", ["patient_user_id"], unique=False)
    op.create_index(op.f("ix_diet_suggestions_doctor_user_id"), "diet_suggestions", ["doctor_user_id"], unique=False)

    op.create_table(
        "emergency_contacts",
        sa.Column("patient_user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("name", sa.String(length=150), nullable=False),
        sa.Column("phone_number", sa.String(length=30), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("patient_user_id"),
    )
    op.create_index(op.f("ix_emergency_contacts_patient_user_id"), "emergency_contacts", ["patient_user_id"], unique=True)

    op.create_table(
        "alert_logs",
        sa.Column("patient_user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("doctor_user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id"), nullable=True),
        sa.Column("trigger_type", sa.String(length=40), nullable=False),
        sa.Column("level", sa.String(length=20), nullable=False),
        sa.Column("message", sa.Text(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_alert_logs_patient_user_id"), "alert_logs", ["patient_user_id"], unique=False)
    op.create_index(op.f("ix_alert_logs_doctor_user_id"), "alert_logs", ["doctor_user_id"], unique=False)

    op.create_table(
        "hydration_logs",
        sa.Column("patient_user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("amount_ml", sa.Integer(), nullable=False),
        sa.Column("logged_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_hydration_logs_patient_user_id"), "hydration_logs", ["patient_user_id"], unique=False)

    op.create_table(
        "activity_logs",
        sa.Column("patient_user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("steps", sa.Integer(), nullable=True),
        sa.Column("exercise_minutes", sa.Integer(), nullable=True),
        sa.Column("logged_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_activity_logs_patient_user_id"), "activity_logs", ["patient_user_id"], unique=False)

    op.create_table(
        "health_reports",
        sa.Column("patient_user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("summary_json", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("pdf_url", sa.String(length=255), nullable=True),
        sa.Column("generated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_health_reports_patient_user_id"), "health_reports", ["patient_user_id"], unique=False)


def downgrade() -> None:
    op.drop_index(op.f("ix_health_reports_patient_user_id"), table_name="health_reports")
    op.drop_table("health_reports")
    op.drop_index(op.f("ix_activity_logs_patient_user_id"), table_name="activity_logs")
    op.drop_table("activity_logs")
    op.drop_index(op.f("ix_hydration_logs_patient_user_id"), table_name="hydration_logs")
    op.drop_table("hydration_logs")
    op.drop_index(op.f("ix_alert_logs_doctor_user_id"), table_name="alert_logs")
    op.drop_index(op.f("ix_alert_logs_patient_user_id"), table_name="alert_logs")
    op.drop_table("alert_logs")
    op.drop_index(op.f("ix_emergency_contacts_patient_user_id"), table_name="emergency_contacts")
    op.drop_table("emergency_contacts")
    op.drop_index(op.f("ix_diet_suggestions_doctor_user_id"), table_name="diet_suggestions")
    op.drop_index(op.f("ix_diet_suggestions_patient_user_id"), table_name="diet_suggestions")
    op.drop_table("diet_suggestions")
    op.drop_index(op.f("ix_reminders_patient_user_id"), table_name="reminders")
    op.drop_table("reminders")
    op.drop_index(op.f("ix_patient_health_profiles_patient_user_id"), table_name="patient_health_profiles")
    op.drop_table("patient_health_profiles")
    op.drop_index(op.f("ix_connected_devices_patient_user_id"), table_name="connected_devices")
    op.drop_table("connected_devices")
