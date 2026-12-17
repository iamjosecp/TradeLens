from pydantic import BaseModel, Field


class Product(BaseModel):
    id: str = Field(min_length=1, max_length=20)
    name: str = Field(min_length=1)
    description: str