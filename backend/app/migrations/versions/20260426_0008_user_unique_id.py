"""add user unique_id

Revision ID: 20260426_0008
Revises: 20260426_0007
Create Date: 2026-04-26 20:05:00
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "20260426_0008"
down_revision: Union[str, Sequence[str], None] = "20260426_0007"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("users", sa.Column("unique_id", sa.String(length=40), nullable=True))
    op.create_index(op.f("ix_users_unique_id"), "users", ["unique_id"], unique=True)


def downgrade() -> None:
    op.drop_index(op.f("ix_users_unique_id"), table_name="users")
    op.drop_column("users", "unique_id")
