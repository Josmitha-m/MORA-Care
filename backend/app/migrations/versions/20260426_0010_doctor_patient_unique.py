"""doctor patient unique pair

Revision ID: 20260426_0010
Revises: 20260426_0009
Create Date: 2026-04-26 20:50:00
"""

from typing import Sequence, Union

from alembic import op

revision: str = "20260426_0010"
down_revision: Union[str, Sequence[str], None] = "20260426_0009"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_unique_constraint(
        "uq_doctor_patient_assignments_doctor_patient",
        "doctor_patient_assignments",
        ["doctor_id", "patient_id"],
    )


def downgrade() -> None:
    op.drop_constraint("uq_doctor_patient_assignments_doctor_patient", "doctor_patient_assignments", type_="unique")
