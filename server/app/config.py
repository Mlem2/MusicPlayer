from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

_ENV_FILE = Path(__file__).resolve().parent.parent / ".env"


class Settings(BaseSettings):
    acoustid_api_key: str = ""
    musicbrainz_user_agent: str = ""
    allowed_origins: str = "*"
    upstream_timeout_seconds: float = 10.0
    cover_art_timeout_seconds: float = 25.0
    acoustid_min_interval_seconds: float = 0.34
    musicbrainz_min_interval_seconds: float = 1.1
    cover_art_min_interval_seconds: float = 1.0
    cover_art_max_bytes: int = 5 * 1024 * 1024

    model_config = SettingsConfigDict(
        env_file=_ENV_FILE,
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def allowed_origins_list(self) -> list[str]:
        return [origin.strip() for origin in self.allowed_origins.split(",") if origin.strip()]
