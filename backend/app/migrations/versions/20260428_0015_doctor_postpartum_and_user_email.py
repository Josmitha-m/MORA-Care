"""add doctor-postpartum assignments and user email

Revision ID: 20260428_0015
Revises: 20260428_0014
Create Date: 2026-04-28 09:35:00
"""

from typing import Sequence, Union

from alembic import op

revision: str = "20260428_0015"
down_revision: Union[str, Sequence[str], None] = "20260428_0014"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute(
        """
        ALTER TABLE users
        ADD COLUMN IF NOT EXISTS email VARCHAR(255);
        """
    )
    op.execute(
        """
        CREATE UNIQUE INDEX IF NOT EXISTS ix_users_email
        ON users (email)
        WHERE email IS NOT NULL;
        """
    )
    op.execute(
        """
        CREATE TABLE IF NOT EXISTS doctor_postpartum_assignments (
            id UUID PRIMARY KEY,
            doctor_id UUID NOT NULL REFERENCES users(id),
            postpartum_id UUID NOT NULL REFERENCES postpartum_profiles(id),
            assigned_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );
        """
    )
    op.execute(
        """
        CREATE UNIQUE INDEX IF NOT EXISTS uq_doctor_postpartum_assignments_doctor_postpartum
        ON doctor_postpartum_assignments (doctor_id, postpartum_id);
        """
    )


def downgrade() -> None:
    # Keep schema additions in downgrade for safety in shared environments.
    pass
