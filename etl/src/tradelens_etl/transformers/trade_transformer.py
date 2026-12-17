from datetime import date
from decimal import Decimal, InvalidOperation
from typing import Any

from tradelens_etl.models.quarantine import Quarantine
from tradelens_etl.models.trade_observation import TradeObservation


class TradeTransformer:

    def transform(
        self,
        raw_data: dict[str, Any],
        dataset_code: str
    ) -> tuple[list[TradeObservation], list[Quarantine]]:

        if raw_data.get("class") != "dataset":
            raise ValueError("Invalid Eurostat dataset")

        observations: list[TradeObservation] = []
        rejected: list[Quarantine] = []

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

        for raw_position, value in entries:

            if value is None:
                continue

            try:

                position = int(raw_position)

                coordinates = self.decode_position(
                    position,
                    categories
                )

                fields = {
                    name.lower(): code
                    for name, code in zip(
                        dimensions,
                        coordinates,
                        strict=True
                    )
                }

                period = fields.get(
                    "time",
                    fields.get("time_period")
                )

                if not isinstance(period, str):
                    raise ValueError("Invalid observation period")  # noqa: TRY004

                if fields["freq"] == "A":
                    observation_date = date(int(period), 1, 1)
                elif fields["freq"] == "M":
                    observation_date = date.fromisoformat(f"{period}-01")
                else:
                    raise ValueError("Unsupported frequency")

                numeric_value = Decimal(str(value))

                if not numeric_value.is_finite():
                    raise ValueError("Observation value is not finite")

                observation = TradeObservation(
                    reporter_id=fields["reporter"],
                    partner_id=fields["partner"],
                    product_id=fields["product"],
                    dataset_code=dataset_code,
                    frequency=fields["freq"],
                    flow=fields["flow"],
                    indicator=fields["indicators"],
                    period=observation_date,
                    value=numeric_value,
                    flag=self.get_flag(statuses, position)
                )

                observations.append(observation)

            except (ValueError, InvalidOperation, IndexError) as error:

                rejected.append(
                    Quarantine(
                        reason=str(error),
                        raw_ref=f"value[{raw_position}]"
                    )
                )

        return observations, rejected

    def decode_position(
        self,
        position: int,
        categories: list[list[str]]
    ) -> list[str]:

        if position < 0:
            raise ValueError("Invalid observation position")

        coordinates = []

        for codes in reversed(categories):

            if not codes:
                raise ValueError("Empty dimension category")

            position, index = divmod(position, len(codes))
            coordinates.append(codes[index])

        if position != 0:
            raise ValueError("Invalid observation position")

        return list(reversed(coordinates))

    def get_flag(
        self,
        statuses: Any,
        position: int
    ) -> str | None:

        if isinstance(statuses, dict):
            return statuses.get(str(position))

        if isinstance(statuses, list):

            if len(statuses) == 1:
                return statuses[0]

            return statuses[position]

        if isinstance(statuses, str):
            return statuses

        return None