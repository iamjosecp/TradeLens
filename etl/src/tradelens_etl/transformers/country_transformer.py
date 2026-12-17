from typing import Any

from tradelens_etl.models.country import Country


class CountryTransformer:

    def transform(
        self,
        raw_data: dict[str, Any]
    ) -> list[Country]:

        dimensions = raw_data["dimension"]

        reporters = dimensions["reporter"]["category"]["label"]
        partners = dimensions["partner"]["category"]["label"]

        countries = {**partners, **reporters}

        return [
            Country(
                id=code,
                name=label[:150],
                description=label
            )
            for code, label in countries.items()
        ]