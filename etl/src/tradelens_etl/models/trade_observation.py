from datetime import date
from decimal import Decimal

from pydantic import BaseModel, Field


class TradeObservation(BaseModel):

    reporter_id: str = Field(max_length=20)
    partner_id: str = Field(max_length=20)
    product_id: str = Field(max_length=20)

    classification_version: str = Field(max_length=30)
    dataset_code: str = Field(max_length=20)

    frequency: str = Field(max_length=10)
    flow: str = Field(max_length=10)
    indicator: str = Field(max_length=50)

    period: date
    value: Decimal | None

    flag: str | None = Field(default=None, max_length=20)