import os
from functools import lru_cache

from dotenv import load_dotenv
from pydantic import BaseModel

class Settings(BaseModel):
    POSTGRES_URL: str
    JWT_SECRET_KEY: str

    def __init__(
        self,
        POSTGRES_URL: str | None,
        JWT_SECRET_KEY: str | None,
    ):
        if POSTGRES_URL is None:
            raise ValueError("POSTGRES_URL environment variable is not set.")
        if JWT_SECRET_KEY is None:
            raise ValueError("JWT_SECRET_KEY environment variable is not set.")
        super().__init__(
            POSTGRES_URL=POSTGRES_URL,
            JWT_SECRET_KEY=JWT_SECRET_KEY,
        )

@lru_cache()
def get_settings() -> Settings:
    load_dotenv()
    return Settings(
        POSTGRES_URL=os.getenv('POSTGRES_URL'),
        JWT_SECRET_KEY=os.getenv('JWT_SECRET_KEY'),
    )

settings = get_settings()
