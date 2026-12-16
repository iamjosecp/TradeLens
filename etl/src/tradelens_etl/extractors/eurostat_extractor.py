import json
from decimal import Decimal
from typing import Any

import httpx

from tradelens_etl.config import Settings


class EurostatExtractor:

    def __init__(self, settings: Settings):
        self.settings = settings

    def extract(self, filters: dict[str, str]) -> dict[str, Any]:
        if not filters:
            raise ValueError("Eurostat requires filters")

        url = (
            f"{self.settings.eurostat_base_url}/"
            f"{self.settings.eurostat_dataset}"
        )

        params = {
            "format": "JSON",
            "lang": "EN",
            **filters
        }

        response = httpx.get(
            url,
            params=params,
            timeout=self.settings.http_timeout
        )

        response.raise_for_status()

        return json.loads(
            response.content,
            parse_float=Decimal
        )