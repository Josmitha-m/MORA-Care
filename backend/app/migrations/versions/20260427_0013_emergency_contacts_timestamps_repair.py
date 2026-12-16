"""repair emergency_contacts timestamp columns

Revision ID: 20260427_0013
Revises: 20260427_0012
Create Date: 2026-04-27 23:08:00
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "20260427_0013"
down_revision: Union[str, Sequence[str], None] = "20260427_0012"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute(
        """
        ALTER TABLE emergency_contacts
        ADD COLUMN IF NOT EXISTS created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW();
        """
    )
    op.execute(
        """
        ALTER TABLE emergency_contacts
        ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW();
        """
    )


def downgrade() -> None:
    # Keep repair columns on downgrade to avoid data loss.
    pass
