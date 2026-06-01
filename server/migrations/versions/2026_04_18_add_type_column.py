"""Add type column to missions

Revision ID: add_type_column
Revises: analyze_missions_v1
Create Date: 2026-04-18 00:00:00.000000

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = 'add_type_column'
down_revision: Union[str, None] = 'analyze_missions_v1'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Add type column to missions table."""
    print("Adding 'type' column to missions table...")
    op.add_column('missions', sa.Column('type', sa.String(), nullable=True, server_default='straight'))
    # Set type to 'straight' for all existing missions
    op.execute("UPDATE missions SET type = 'straight' WHERE type IS NULL OR type = ''")
    # Make the column not null
    op.alter_column('missions', 'type', nullable=False)


def downgrade() -> None:
    """Remove type column from missions table."""
    print("Downgrading...")
    # op.drop_column('missions', 'type')