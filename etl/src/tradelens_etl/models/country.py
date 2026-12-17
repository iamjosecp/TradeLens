from pydantic import BaseModel, Field


class Country(BaseModel):
    id: str = Field(max_length=20)
    name: str = Field(max_length=150)
    description: str