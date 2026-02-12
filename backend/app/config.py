"""Application configuration from environment."""
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    database_url: str = "sqlite:///./attendance.db"
    secret_key: str = "change-me-in-production"
    algorithm: str = "HS256"
    access_token_expire_minutes: int = 30
    face_match_threshold: float = 0.6
    face_embedding_model: str = "small"
    # Liveness: min mean pixel diff between two frames (reject static photo)
    liveness_min_diff: float = 3.0
    cors_origins: str = "http://localhost:3000,http://localhost:3001,http://127.0.0.1:3000,http://127.0.0.1:3001"

    class Config:
        env_file = ".env"
        extra = "ignore"


settings = Settings()
