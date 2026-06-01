from typing import Dict, List
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import Column, select
from sqlalchemy.ext.asyncio import AsyncSession

from ..auth.dependencies import get_current_user
from ..auth.models import User, UserModel
from ..auth.router import user_model_to_dict
from ..database import get_session
from ..gzip_handler import GzipRoute
from .analyzer import analyze_mission
from .models import (Coordinates, Mission, MissionCreate, MissionModel,
                     MissionSummary, MissionUpdate, MissionWithUser, SLMPoint)

router = APIRouter(prefix="/missions", tags=["missions"], route_class=GzipRoute)

async def get_user_from_ids(user_ids: set[Column[UUID]], db: AsyncSession) -> Dict[UUID, User]:
    users = {}
    if user_ids:
        users_result = await db.execute(select(UserModel).where(UserModel.id.in_(user_ids)))
        users_models = users_result.scalars().all()
        for user_model in users_models:
            user_dict = user_model_to_dict(user_model)
            users[user_model.id] = User.model_validate(user_dict)
    return users

def db_to_model_mission(db_model: MissionModel) -> Mission:
    path_before_line_data = getattr(db_model, "path_before_line", None)  # Get raw path data
    path_before_line = [SLMPoint.from_array(p) for p in path_before_line_data] if path_before_line_data else None
    path_on_line_data = getattr(db_model, "path_on_line", None)  # Get raw path data
    path_on_line = [SLMPoint.from_array(p) for p in path_on_line_data] if path_on_line_data else None
    path_after_line_data = getattr(db_model, "path_after_line", None)  # Get raw path data
    path_after_line = [SLMPoint.from_array(p) for p in path_after_line_data] if path_after_line_data else None
    return Mission(
        id=str(getattr(db_model, "id")),
        user_id=str(getattr(db_model, "user_id")),
        title=str(getattr(db_model, "title")),
        description=str(getattr(db_model, "description")) if getattr(db_model, "description") else None,
        youtube_url=str(getattr(db_model, "youtube_url")) if getattr(db_model, "youtube_url") else None,
        type=str(getattr(db_model, "type")),
        start_point=Coordinates(
            latitude=float(getattr(db_model, "start_point_latitude")),
            longitude=float(getattr(db_model, "start_point_longitude"))
        ),
        end_point=Coordinates(
            latitude=float(getattr(db_model, "end_point_latitude")),
            longitude=float(getattr(db_model, "end_point_longitude"))
        ),
        path_before_line=path_before_line,
        path_on_line=path_on_line,
        path_after_line=path_after_line,
        path_file=str(getattr(db_model, "path_file")) if getattr(db_model, "path_file") else None,
        created_at=getattr(db_model, "created_at"),
        updated_at=getattr(db_model, "updated_at"),
        duration=getattr(db_model, "duration"),
        average_deviation=getattr(db_model, "average_deviation"),
        completion_percentage=getattr(db_model, "completion_percentage"),
        is_completed=getattr(db_model, "is_completed"),
        line_length=getattr(db_model, "line_length"),
        average_speed_on_line=getattr(db_model, "average_speed_on_line"),
        real_distance_traveled=getattr(db_model, "real_distance_traveled"),
        max_deviation=getattr(db_model, "max_deviation"),
        medal=getattr(db_model, "medal"),
        mission_date_start=getattr(db_model, "mission_date_start", None),
        mission_date_end=getattr(db_model, "mission_date_start", None),
        is_geodesic=getattr(db_model, "is_geodesic"),
    )

def db_to_model_mission_with_user(db_model: MissionModel, users_dict: Dict[UUID, User]) -> MissionWithUser:
    if db_model.user_id not in users_dict:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="User not found in users dictionary",
        )
    path_before_line_data = getattr(db_model, "path_before_line", None)  # Get raw path data
    path_before_line = [SLMPoint.from_array(p) for p in path_before_line_data] if path_before_line_data else None
    path_on_line_data = getattr(db_model, "path_on_line", None)  # Get raw path data
    path_on_line = [SLMPoint.from_array(p) for p in path_on_line_data] if path_on_line_data else None
    path_after_line_data = getattr(db_model, "path_after_line", None)  # Get raw path data
    path_after_line = [SLMPoint.from_array(p) for p in path_after_line_data] if path_after_line_data else None
    return MissionWithUser(
        id=str(getattr(db_model, "id")),
        user=users_dict[UUID(str(db_model.user_id))],
        title=str(getattr(db_model, "title")),
        description=str(getattr(db_model, "description")) if getattr(db_model, "description") else None,
        youtube_url=str(getattr(db_model, "youtube_url")) if getattr(db_model, "youtube_url") else None,
        type=str(getattr(db_model, "type")),
        start_point=Coordinates(
            latitude=float(getattr(db_model, "start_point_latitude")),
            longitude=float(getattr(db_model, "start_point_longitude"))
        ),
        end_point=Coordinates(
            latitude=float(getattr(db_model, "end_point_latitude")),
            longitude=float(getattr(db_model, "end_point_longitude"))
        ),
        path_before_line=path_before_line,
        path_on_line=path_on_line,
        path_after_line=path_after_line,
        path_file=str(getattr(db_model, "path_file")) if getattr(db_model, "path_file") else None,
        created_at=getattr(db_model, "created_at"),
        updated_at=getattr(db_model, "updated_at"),
        duration=getattr(db_model, "duration"),
        average_deviation=getattr(db_model, "average_deviation"),
        completion_percentage=getattr(db_model, "completion_percentage"),
        is_completed=getattr(db_model, "is_completed"),
        line_length=getattr(db_model, "line_length"),
        average_speed_on_line=getattr(db_model, "average_speed_on_line"),
        real_distance_traveled=getattr(db_model, "real_distance_traveled"),
        max_deviation=getattr(db_model, "max_deviation"),
        medal=getattr(db_model, "medal"),
        mission_date_start=getattr(db_model, "mission_date_start", None),
        mission_date_end=getattr(db_model, "mission_date_start", None),
        is_geodesic=getattr(db_model, "is_geodesic"),
    )

@router.post("/", response_model=Mission)
async def create_mission(
    mission: MissionCreate,
    db: AsyncSession = Depends(get_session),
    current_user: UserModel = Depends(get_current_user),
):
    mission_data, error = analyze_mission(mission, current_user)
    if error:
        raise HTTPException(status_code=400, detail=error)
    
    db.add(mission_data)
    await db.commit()
    await db.refresh(mission_data)
    return db_to_model_mission(mission_data)

@router.get("/", response_model=List[MissionSummary])
async def list_missions(
    user_id: UUID | None = None,
    db: AsyncSession = Depends(get_session),
):
    # Only select columns needed for MissionSummary (exclude large path data and path_file)
    query = select(
        MissionModel.id,
        MissionModel.user_id,
        MissionModel.title,
        MissionModel.description,
        MissionModel.youtube_url,
        MissionModel.type,
        MissionModel.start_point_latitude,
        MissionModel.start_point_longitude,
        MissionModel.end_point_latitude,
        MissionModel.end_point_longitude,
        MissionModel.created_at,
        MissionModel.updated_at,
        MissionModel.duration,
        MissionModel.average_deviation,
        MissionModel.completion_percentage,
        MissionModel.is_completed,
        MissionModel.line_length,
        MissionModel.average_speed_on_line,
        MissionModel.real_distance_traveled,
        MissionModel.max_deviation,
        MissionModel.medal,
        MissionModel.mission_date_start,
        MissionModel.mission_date_end,
        MissionModel.is_geodesic,
    )
    if user_id:
        query = query.filter(MissionModel.user_id == user_id)
    result = await db.execute(query)
    rows = result.fetchall()
    
    # Extract user_ids to fetch user details
    user_ids = {row.user_id for row in rows}
    users = await get_user_from_ids(user_ids, db)
    
    # Convert rows to MissionSummary objects
    missions = []
    for row in rows:
        mission_summary = MissionSummary(
            id=str(row.id),
            user=users[row.user_id],
            title=row.title,
            description=row.description,
            youtube_url=row.youtube_url,
            type=row.type,
            start_point=Coordinates(latitude=row.start_point_latitude, longitude=row.start_point_longitude),
            end_point=Coordinates(latitude=row.end_point_latitude, longitude=row.end_point_longitude),
            created_at=row.created_at,
            updated_at=row.updated_at,
            duration=row.duration,
            average_deviation=row.average_deviation,
            completion_percentage=row.completion_percentage,
            is_completed=row.is_completed,
            line_length=row.line_length,
            average_speed_on_line=row.average_speed_on_line,
            real_distance_traveled=row.real_distance_traveled,
            max_deviation=row.max_deviation,
            medal=row.medal,
            mission_date_start=row.mission_date_start,
            mission_date_end=row.mission_date_end,
            is_geodesic=row.is_geodesic,
        )
        missions.append(mission_summary)
    
    return missions

@router.get("/{mission_id}", response_model=MissionWithUser)
async def get_mission(
    mission_id: UUID,
    db: AsyncSession = Depends(get_session),
):
    result = await db.execute(select(MissionModel).filter(MissionModel.id == mission_id))
    mission = result.scalar_one_or_none()
    if not mission:
        raise HTTPException(status_code=404, detail="Mission not found")
    users = await get_user_from_ids({mission.user_id}, db)
    return db_to_model_mission_with_user(mission, users)

@router.patch("/{mission_id}", response_model=Mission)
async def update_mission(
    mission_id: UUID,
    mission_update: MissionUpdate,
    db: AsyncSession = Depends(get_session),
    current_user: UserModel = Depends(get_current_user),
):
    result = await db.execute(select(MissionModel).filter(MissionModel.id == mission_id))
    mission = result.scalar_one_or_none()
    if not mission:
        raise HTTPException(status_code=404, detail="Mission not found")
    if str(mission.user_id) != str(current_user.id) and not str(current_user.username) == 'corentin':
        raise HTTPException(status_code=403, detail="Not authorized to update this mission")
    
    should_reanalyze = False
    
    if mission_update.title is not None:
        setattr(mission, "title", mission_update.title)
    if mission_update.description is not None:
        setattr(mission, "description", mission_update.description)
    if mission_update.youtube_url is not None:
        setattr(mission, "youtube_url", mission_update.youtube_url)
    if mission_update.start_point is not None:
        setattr(mission, "start_point_latitude", mission_update.start_point.latitude)
        setattr(mission, "start_point_longitude", mission_update.start_point.longitude)
        should_reanalyze = True
    if mission_update.end_point is not None:
        setattr(mission, "end_point_latitude", mission_update.end_point.latitude)
        setattr(mission, "end_point_longitude", mission_update.end_point.longitude)
        should_reanalyze = True
    if mission_update.mission_date_start is not None:
        setattr(mission, "mission_date_start", mission_update.mission_date_start)
    if mission_update.mission_date_end is not None:
        setattr(mission, "mission_date_end", mission_update.mission_date_end)
    if mission_update.is_geodesic is not None:
        if mission_update.is_geodesic != mission.is_geodesic:
            should_reanalyze = True
        setattr(mission, "is_geodesic", mission_update.is_geodesic)
    
    # Re-analyze if the line or is_geodesic changed
    if should_reanalyze:
        # Build a temporary MissionCreate object for re-analysis
        mission_create = MissionCreate(
            user_id=str(getattr(mission, "user_id")),
            title=str(getattr(mission, "title")),
            description=str(getattr(mission, "description")) if getattr(mission, "description") else None,
            type=str(getattr(mission, "type")),
            start_point=Coordinates(
                latitude=float(getattr(mission, "start_point_latitude")),
                longitude=float(getattr(mission, "start_point_longitude"))
            ),
            end_point=Coordinates(
                latitude=float(getattr(mission, "end_point_latitude")),
                longitude=float(getattr(mission, "end_point_longitude"))
            ),
            path_file=str(getattr(mission, "path_file")) if getattr(mission, "path_file") else None,
            mission_date_start=getattr(mission, "mission_date_start", None),
            mission_date_end=getattr(mission, "mission_date_start", None),
            is_geodesic=bool(getattr(mission, "is_geodesic")),
        )
        analyzed_mission, error = analyze_mission(mission_create, current_user)
        if error or analyzed_mission is None:
            raise HTTPException(status_code=400, detail=f"Error re-analyzing mission: {error}")
        mission.path_before_line = analyzed_mission.path_before_line
        mission.path_on_line = analyzed_mission.path_on_line
        mission.path_after_line = analyzed_mission.path_after_line
        mission.duration = analyzed_mission.duration
        mission.average_deviation = analyzed_mission.average_deviation
        mission.completion_percentage = analyzed_mission.completion_percentage
        mission.is_completed = analyzed_mission.is_completed
        mission.line_length = analyzed_mission.line_length
        mission.real_distance_traveled = analyzed_mission.real_distance_traveled
        mission.max_deviation = analyzed_mission.max_deviation
    
    await db.commit()
    await db.refresh(mission)
    return db_to_model_mission(mission)

@router.delete("/{mission_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_mission(
    mission_id: UUID,
    db: AsyncSession = Depends(get_session),
    current_user: UserModel = Depends(get_current_user),
):
    result = await db.execute(select(MissionModel).filter(MissionModel.id == mission_id))
    mission = result.scalar_one_or_none()
    if not mission:
        raise HTTPException(status_code=404, detail="Mission not found")
    if str(mission.user_id) != str(current_user.id):
        raise HTTPException(status_code=403, detail="Not authorized to delete this mission")
    
    await db.delete(mission)
    await db.commit()
