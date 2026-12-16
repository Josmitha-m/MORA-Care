"""appointments support postpartum profiles

Revision ID: 20260428_0016
Revises: 20260428_0015
Create Date: 2026-04-28
"""

from typing import Sequence, Union

from alembic import op

revision: str = "20260428_0016"
down_revision: Union[str, Sequence[str], None] = "20260428_0015"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute(
        """
        ALTER TABLE appointments
        ADD COLUMN IF NOT EXISTS postpartum_profile_id UUID NULL
        REFERENCES postpartum_profiles(id);
        """
    )
    op.execute(
        """
        ALTER TABLE appointments
        ALTER COLUMN patient_id DROP NOT NULL;
        """
    )
    op.execute(
        """
        ALTER TABLE appointments
        ADD CONSTRAINT chk_appointments_patient_or_postpartum
        CHECK (
          (patient_id IS NOT NULL AND postpartum_profile_id IS NULL)
          OR (patient_id IS NULL AND postpartum_profile_id IS NOT NULL)
        ) NOT VALID;
        """
    )
    op.execute("ALTER TABLE appointments VALIDATE CONSTRAINT chk_appointments_patient_or_postpartum;")


def downgrade() -> None:
    pass
