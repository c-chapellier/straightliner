import uuid
from typing import Optional

from pydantic import BaseModel, EmailStr
from sqlalchemy import Column, DateTime, String, func
from sqlalchemy.dialects.postgresql import UUID

from ..database import Base, TimestampedModel


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"

class TokenData(BaseModel):
    username: str
    user_id: str

class LoginCredentials(BaseModel):
    username: str
    password: str

class UsernameCheck(BaseModel):
    username: str
    
class EmailCheck(BaseModel):
    email: EmailStr
    
class AvailabilityResponse(BaseModel):
    available: bool

class UserModel(Base):
    __tablename__ = "users"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    username = Column(String, unique=True, nullable=False)
    email = Column(String, unique=True, nullable=False)
    firstname = Column(String, nullable=False)
    lastname = Column(String, nullable=False)
    password_hash = Column(String, nullable=False)
    profile_picture = Column(String)
    bio = Column(String)
    youtube_url = Column(String)
    country = Column(String)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

class UserBase(BaseModel):
    username: str
    firstname: str
    lastname: str
    profile_picture: Optional[str] = None
    bio: Optional[str] = None
    youtube_url: Optional[str] = None
    country: Optional[str] = None

class UserCreate(UserBase):
    email: EmailStr
    password: str

class User(UserBase, TimestampedModel):
    id: uuid.UUID
    email: EmailStr

class UserPrivate(UserBase, TimestampedModel):
    id: uuid.UUID

class UserUpdate(BaseModel):
    profile_picture: Optional[str] = None
    bio: Optional[str] = None
    youtube_url: Optional[str] = None
    country: Optional[str] = None
    new_password: Optional[str] = None
    current_password: Optional[str] = None