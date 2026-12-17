from pydantic import BaseModel, Field


class Quarantine(BaseModel):

    reason: str = Field(min_length=1)
    raw_ref: str = Field(min_length=1)
