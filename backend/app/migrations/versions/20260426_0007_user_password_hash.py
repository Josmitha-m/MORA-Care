"""add user password_hash

Revision ID: 20260426_0007
Revises: 20260425_0006
Create Date: 2026-04-26 12:00:00
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "20260426_0007"
down_revision: Union[str, Sequence[str], None] = "20260425_0006"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("users", sa.Column("password_hash", sa.String(length=255), nullable=True))


def downgrade() -> None:
    op.drop_column("users", "password_hash")
