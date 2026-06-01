"""Analyze existing missions and update path data

Revision ID: analyze_missions_v1
Revises: de6478527093
Create Date: 2025-11-23 00:00:00.000000

"""
import json
import os
import sys
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

# Add src to path to import models
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', '..'))

from src.missions.analyzer import analyze_mission
from src.missions.models import Coordinates, MissionCreate, SLMPoint

# revision identifiers, used by Alembic.
revision: str = 'analyze_missions_v1'
down_revision: Union[str, None] = 'de6478527093'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema - analyze missions."""
    # Use the sync connection available in the migration context
    connection = op.get_bind()
    
    # Fetch all missions
    missions_result = connection.execute(
        sa.text("SELECT id, user_id, title, description, start_point_latitude, start_point_longitude, end_point_latitude, end_point_longitude, path_file, is_geodesic FROM missions")
    )
    missions = missions_result.fetchall()
    print(f"Processing {len(missions)} missions...")
    
    for mission_row in missions:
        try:
            # print all available columns names for debugging
            print(f"Analyzing mission {mission_row[0]} with columns: {mission_row._fields}")
            mission_id = mission_row[0]
            user_id = mission_row[1]
            title = mission_row[2]
            description = mission_row[3]
            start_lat = mission_row[4]
            start_lon = mission_row[5]
            end_lat = mission_row[6]
            end_lon = mission_row[7]
            path_file = mission_row[8]
            is_geodesic = mission_row[9]
            
            # Fetch the user
            user_result = connection.execute(
                sa.text("SELECT id FROM users WHERE id = :user_id"),
                {"user_id": str(user_id)}
            )
            user_row = user_result.fetchone()
            
            if not user_row:
                print(f"User {user_id} not found for mission {mission_id}, skipping")
                continue
            
            # Create a simple user object for analysis
            class SimpleUser:
                def __init__(self, user_id):
                    self.id = user_id
            user = SimpleUser(user_id)
            
            # Convert DB data to pydantic models
            start_point = Coordinates(
                latitude=float(start_lat),
                longitude=float(start_lon)
            )
            end_point = Coordinates(
                latitude=float(end_lat),
                longitude=float(end_lon)
            )
            
            # Create MissionCreate object for analysis
            mission_create = MissionCreate(
                user_id=str(user_id),
                title=title,
                description=description,
                start_point=start_point,
                end_point=end_point,
                path_file=path_file,
                is_geodesic=is_geodesic
            )

            if (is_geodesic is False):
                print(f"Mission {mission_id} - {title} is not geodesic, skipping analysis")
                continue
            
            # Analyze the mission
            analyzed_mission, error = analyze_mission(mission_create, user)  # type: ignore
            
            if analyzed_mission is None or error:
                print(f"Error analyzing mission {mission_id}: {error}")
                continue
            
            # Update the mission in the database
            connection.execute(
                sa.text("UPDATE missions SET path_before_line = :path_before_line WHERE id = :id"),
                {"path_before_line": json.dumps(analyzed_mission.path_before_line), "id": str(mission_id)}
            )
            connection.execute(
                sa.text("UPDATE missions SET path_on_line = :path_on_line WHERE id = :id"),
                {"path_on_line": json.dumps(analyzed_mission.path_on_line), "id": str(mission_id)}
            )
            connection.execute(
                sa.text("UPDATE missions SET path_after_line = :path_after_line WHERE id = :id"),
                {"path_after_line": json.dumps(analyzed_mission.path_after_line), "id": str(mission_id)}
            )
            connection.execute(
                sa.text("UPDATE missions SET duration = :duration WHERE id = :id"),
                {"duration": analyzed_mission.duration, "id": str(mission_id)}
            )
            connection.execute(
                sa.text("UPDATE missions SET average_deviation = :average_deviation WHERE id = :id"),
                {"average_deviation": analyzed_mission.average_deviation, "id": str(mission_id)}
            )
            connection.execute(
                sa.text("UPDATE missions SET completion_percentage = :completion_percentage WHERE id = :id"),
                {"completion_percentage": analyzed_mission.completion_percentage, "id": str(mission_id)}
            )
            connection.execute(
                sa.text("UPDATE missions SET is_completed = :is_completed WHERE id = :id"),
                {"is_completed": analyzed_mission.is_completed, "id": str(mission_id)}
            )
            connection.execute(
                sa.text("UPDATE missions SET line_length = :line_length WHERE id = :id"),
                {"line_length": analyzed_mission.line_length, "id": str(mission_id)}
            )
            connection.execute(
                sa.text("UPDATE missions SET real_distance_traveled = :real_distance_traveled WHERE id = :id"),
                {"real_distance_traveled": analyzed_mission.real_distance_traveled, "id": str(mission_id)}
            )
            connection.execute(
                sa.text("UPDATE missions SET max_deviation = :max_deviation WHERE id = :id"),
                {"max_deviation": analyzed_mission.max_deviation, "id": str(mission_id)}
            )
            print(f"Successfully analyzed mission {mission_id} - {analyzed_mission.title} - {analyzed_mission.is_geodesic}")
            
        except Exception as e:
            print(f"Exception analyzing mission {mission_row[0]}: {str(e)}")
            import traceback
            traceback.print_exc()
            continue
    
    print("Migration completed successfully")


def downgrade() -> None:
    """Downgrade schema - cannot downgrade data analysis."""
    print("Downgrade not supported for this migration")
