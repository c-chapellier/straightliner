from datetime import datetime, timezone
from typing import AsyncGenerator, Optional

from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import (AsyncSession, async_sessionmaker,
                                    create_async_engine)
from sqlalchemy.ext.declarative import declarative_base

from .config import settings

engine = create_async_engine(
    settings.POSTGRES_URL.replace('postgresql://', 'postgresql+psycopg://'),
    echo=False,
    pool_size=3,
    max_overflow=5,
    pool_timeout=20,
    pool_recycle=300,
    pool_pre_ping=True,
)

async_session = async_sessionmaker(
    engine,
    class_=AsyncSession,
    expire_on_commit=False,
    autocommit=False,
    autoflush=False
)

Base = declarative_base()

async def get_session() -> AsyncGenerator[AsyncSession, None]:
    async with async_session() as session:
        yield session

class TimestampedModel(BaseModel):
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: Optional[datetime] = None
