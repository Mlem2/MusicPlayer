from pydantic import BaseModel, Field, field_validator


class HealthResponse(BaseModel):
    status: str


class AcoustIdLookupRequest(BaseModel):
    fingerprint: str = Field(max_length=65_536)
    duration: float = Field(gt=0, allow_inf_nan=False)

    @field_validator("fingerprint")
    @classmethod
    def fingerprint_not_blank(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("fingerprint must not be empty")
        return value


class AcoustIdRecording(BaseModel):
    id: str = ""
    title: str = ""
    artists: list[str] = Field(default_factory=list)
    duration: int | None = None


class AcoustIdResult(BaseModel):
    id: str = ""
    score: float = 0.0
    recordings: list[AcoustIdRecording] = Field(default_factory=list)


class AcoustIdLookupResponse(BaseModel):
    results: list[AcoustIdResult] = Field(default_factory=list)


class MusicBrainzAlbum(BaseModel):
    releaseId: str = ""
    releaseGroupId: str | None = None
    title: str = ""
    date: str | None = None


class MusicBrainzRecording(BaseModel):
    id: str = ""
    title: str = ""
    artists: list[str] = Field(default_factory=list)
    artistCredit: str = ""
    durationMs: int | None = None
    album: MusicBrainzAlbum | None = None
