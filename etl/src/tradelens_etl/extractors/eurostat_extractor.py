import hashlib
import json
from dataclasses import dataclass
from datetime import UTC, datetime
from decimal import Decimal
from typing import Any
from urllib.parse import urlencode

import httpx

from tradelens_etl.config import Settings


@dataclass(frozen=True)
class ExtractionResult:
    data: dict[str, Any]
    checksum: str
    retrieved_at: datetime


class EurostatExtractor:

    def __init__(self, settings: Settings):
        self.settings = settings

    def build_url(self, filters: dict[str, str]) -> str:

        if not filters:
            raise ValueError("Eurostat requires filters")

        params = {
            **filters,
            "format": "JSON",
            "lang": "EN"
        }

        query = urlencode(sorted(params.items()))

        return (
            f"{self.settings.eurostat_base_url}/"
            f"{self.settings.eurostat_dataset}?{query}"
        )

    def extract(self, filters: dict[str, str]) -> ExtractionResult:

        response = httpx.get(
            self.build_url(filters),
            timeout=self.settings.http_timeout
        )

        response.raise_for_status()

        data = json.loads(
            response.content,
            parse_float=Decimal
        )

        if not isinstance(data, dict) or data.get("class") != "dataset":
            raise ValueError("Invalid Eurostat response")

        return ExtractionResult(
            data=data,
            checksum=hashlib.sha256(response.content).hexdigest(),
            retrieved_at=datetime.now(UTC)
        )