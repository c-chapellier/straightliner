import uuid
from datetime import date, datetime
from typing import Any, List, Optional

from pydantic import BaseModel
from sqlalchemy import JSON, Column, Date, DateTime, Float, ForeignKey, String, func, Boolean, Computed
from sqlalchemy.dialects.postgresql import UUID

from ..auth.models import User
from ..database import Base, TimestampedModel


class MissionModel(Base):
    __tablename__ = "missions"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    title = Column(String, nullable=False)
    description = Column(String)
    youtube_url = Column(String)
    type = Column(String, nullable=False)
    is_geodesic = Column(Boolean, nullable=False)
    start_point_latitude = Column(Float, nullable=False)
    start_point_longitude = Column(Float, nullable=False)
    end_point_latitude = Column(Float, nullable=False)
    end_point_longitude = Column(Float, nullable=False)
    path_before_line = Column(JSON)  # Store path as a compact JSON array: [[lat, lon, ele, timestamp, ...], ...]
    path_on_line = Column(JSON)
    path_after_line = Column(JSON)
    path_file = Column(String)  # Store base64 encoded original GPX file
    duration = Column(Float, nullable=True)  # Duration in seconds
    average_deviation = Column(Float, nullable=True)
    completion_percentage = Column(Float, nullable=True)
    is_completed = Column(Boolean, nullable=True)
    line_length = Column(Float, nullable=True)
    average_speed_on_line = Column(Float, Computed('line_length / NULLIF(duration, 0)', persisted=True), nullable=True)
    real_distance_traveled = Column(Float, nullable=True)
    max_deviation = Column(Float, nullable=True)
    medal = Column(String, Computed("CASE WHEN max_deviation < 25 THEN 'platinum' WHEN max_deviation < 50 THEN 'gold' WHEN max_deviation < 75 THEN 'silver' WHEN max_deviation < 100 THEN 'bronze' ELSE 'none' END", persisted=True), nullable=True)
    mission_date_start = Column(Date, nullable=True)
    mission_date_end = Column(Date, nullable=True)  # If same as start, it's a single date
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

class Coordinates(BaseModel):
    latitude: float
    longitude: float

class SLMPoint(Coordinates):
    elevation: Optional[float] = None
    timestamp: Optional[datetime] = None
    t: Optional[float] = None
    intersection_point: Optional[tuple[float, float]] = None
    deviation: Optional[float] = None

    def to_array(self) -> List[Any]:
        """Convert SLM point to a compact array format"""
        return [
            self.latitude,
            self.longitude,
            self.elevation,
            self.timestamp.isoformat() if self.timestamp else None,
            self.t,
            self.intersection_point,
            self.deviation,
        ]
    
    @classmethod
    def from_array(cls, data: List[Any]) -> "SLMPoint":
        """Create SLM point from array format"""
        lat, lon, ele, ts, t, inter, dev = data + [None] * (7 - len(data))  # Handle backward compatibility
        return cls(
            latitude=float(lat),
            longitude=float(lon),
            elevation=float(ele) if ele is not None else None,
            timestamp=datetime.fromisoformat(ts) if isinstance(ts, str) else None,
            t=float(t) if t is not None else None,
            intersection_point=tuple(inter) if inter is not None else None,
            deviation=float(dev) if dev is not None else None,
        )

class MissionBase(BaseModel):
    title: str
    description: Optional[str] = None
    youtube_url: Optional[str] = None
    type: str
    start_point: Coordinates
    end_point: Coordinates
    path_before_line: Optional[List[SLMPoint]] = None
    path_on_line: Optional[List[SLMPoint]] = None
    path_after_line: Optional[List[SLMPoint]] = None
    path_file: Optional[str] = None  # base64 encoded GPX file
    duration: Optional[float] = None  # Duration in seconds
    average_deviation: Optional[float] = None
    completion_percentage: Optional[float] = None
    is_completed: Optional[bool] = None
    line_length: Optional[float] = None
    average_speed_on_line: Optional[float] = None
    real_distance_traveled: Optional[float] = None
    max_deviation: Optional[float] = None
    medal: Optional[str] = None
    mission_date_start: Optional[date] = None
    mission_date_end: Optional[date] = None
    is_geodesic: Optional[bool] = None

class MissionUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    youtube_url: Optional[str] = None
    type: Optional[str] = None
    start_point: Optional[Coordinates] = None
    end_point: Optional[Coordinates] = None
    mission_date_start: Optional[date] = None
    mission_date_end: Optional[date] = None
    is_geodesic: Optional[bool] = None

class MissionSummary(BaseModel):
    id: str
    user: User
    title: str
    description: Optional[str] = None
    youtube_url: Optional[str] = None
    type: str
    start_point: Coordinates
    end_point: Coordinates
    created_at: datetime
    updated_at: Optional[datetime] = None
    duration: Optional[float] = None  # Duration in seconds
    average_deviation: Optional[float] = None
    completion_percentage: Optional[float] = None
    is_completed: Optional[bool] = None
    line_length: Optional[float] = None
    average_speed_on_line: Optional[float] = None
    real_distance_traveled: Optional[float] = None
    max_deviation: Optional[float] = None
    medal: Optional[str] = None
    mission_date_start: Optional[date] = None
    mission_date_end: Optional[date] = None
    is_geodesic: Optional[bool] = None

class MissionCreate(MissionBase):
    user_id: str

class Mission(MissionBase, TimestampedModel):
    id: str
    user_id: str

class MissionWithUser(MissionBase, TimestampedModel):
    id: str
    user: User
