from datetime import date
from decimal import Decimal
from typing import Any

from tradelens_etl.models.trade_observation import TradeObservation


class TradeTransformer:

    def transform(
        self,
        raw_data: dict[str, Any],
        dataset_code: str,
        classification_version: str
    ) -> list[TradeObservation]:

        if raw_data.get("class") != "dataset":
            raise ValueError("Invalid Eurostat dataset")

        observations: list[TradeObservation] = []

        dimensions = raw_data["id"]
        categories = []

        for dimension in dimensions:
            category = raw_data["dimension"][dimension]["category"]
            index = category.get("index")

            if isinstance(index, dict):
                codes = sorted(index, key=index.get)
            elif isinstance(index, list):
                codes = index
            else:
                codes = list(category["label"])

            categories.append(codes)

        values = raw_data["value"]
        statuses = raw_data.get("status", {})

        entries = (
            values.items()
            if isinstance(values, dict)
            else enumerate(values)
        )

        for position, value in entries:

            if value is None:
                continue

            position = int(position)
            coordinates = self.decode_position(position, categories)

            fields = {
                name.lower(): code
                for name, code in zip(dimensions, coordinates, strict=True)
            }

            period = fields.get("time", fields.get("time_period"))

            if fields["freq"] == "A":
                observation_date = date(int(period), 1, 1)
            else:
                observation_date = date.fromisoformat(f"{period}-01")

            observation = TradeObservation(
                reporter_id=fields["reporter"],
                partner_id=fields["partner"],
                product_id=fields["product"],
                classification_version=classification_version,
                dataset_code=dataset_code,
                frequency=fields["freq"],
                flow=fields["flow"],
                indicator=fields["indicators"],
                period=observation_date,
                value=Decimal(str(value)),
                flag=self.get_flag(statuses, position)
            )

            observations.append(observation)

        return observations

    def decode_position(
        self,
        position: int,
        categories: list[list[str]]
    ) -> list[str]:

        coordinates = []

        for codes in reversed(categories):
            position, index = divmod(position, len(codes))
            coordinates.append(codes[index])

        if position != 0:
            raise ValueError("Invalid observation position")

        return list(reversed(coordinates))

    def get_flag(self, statuses: Any, position: int) -> str | None:

        if isinstance(statuses, dict):
            return statuses.get(str(position))

        if isinstance(statuses, list):
            if len(statuses) == 1:
                return statuses[0]

            return statuses[position]

        if isinstance(statuses, str):
            return statuses

        return None