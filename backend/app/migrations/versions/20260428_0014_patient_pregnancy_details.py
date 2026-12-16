"""add pregnancy detail columns

Revision ID: 20260428_0014
Revises: 20260427_0013
Create Date: 2026-04-28 08:45:00
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "20260428_0014"
down_revision: Union[str, Sequence[str], None] = "20260427_0013"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute(
        """
        ALTER TABLE patient_health_profiles
        ADD COLUMN IF NOT EXISTS expected_due_date DATE;
        """
    )
    op.execute(
        """
        ALTER TABLE patient_health_profiles
        ADD COLUMN IF NOT EXISTS lmp_date DATE;
        """
    )


def downgrade() -> None:
    # Keep fields in downgrade for safety.
    pass
