import json
from datetime import date
from decimal import Decimal
from pathlib import Path
from typing import Any

import pytest

from tradelens_etl.models.trade_observation import TradeObservation
from tradelens_etl.transformers.trade_transformer import TradeTransformer

FIXTURE_DIR = Path(__file__).resolve().parents[1] / "fixtures" / "eurostat"
DATASET_CODE = "DS-045409"


def load_fixture(name: str) -> dict[str, Any]:
    return json.loads(
        (FIXTURE_DIR / name).read_text(encoding="utf-8"),
        parse_float=Decimal,
    )


@pytest.fixture
def monthly_dataset() -> dict[str, Any]:
    return load_fixture("monthly_sparse_object.json")


def test_transform_should_decode_monthly_sparse_object_values_and_dimensions(
    monthly_dataset: dict[str, Any],
) -> None:
    # Arrange
    transformer = TradeTransformer()

    # Act
    observations, rejected = transformer.transform(monthly_dataset, DATASET_CODE)

    # Assert
    assert rejected == []
    assert observations == [
        TradeObservation(
            reporter_id="ES",
            partner_id="FR",
            product_id="090111",
            dataset_code=DATASET_CODE,
            frequency="M",
            flow="1",
            indicator="VALUE_IN_EUROS",
            period=date(2024, 1, 1),
            value=Decimal("123456789012345678.123456789012345678"),
            flag="p",
        ),
        TradeObservation(
            reporter_id="ES",
            partner_id="FR",
            product_id="090111",
            dataset_code=DATASET_CODE,
            frequency="M",
            flow="2",
            indicator="VALUE_IN_EUROS",
            period=date(2024, 1, 1),
            value=Decimal("0"),
            flag=None,
        ),
        TradeObservation(
            reporter_id="ES",
            partner_id="US",
            product_id="090111",
            dataset_code=DATASET_CODE,
            frequency="M",
            flow="1",
            indicator="VALUE_IN_EUROS",
            period=date(2024, 1, 1),
            value=Decimal("42.125"),
            flag="e",
        ),
        TradeObservation(
            reporter_id="ES",
            partner_id="US",
            product_id="090111",
            dataset_code=DATASET_CODE,
            frequency="M",
            flow="2",
            indicator="VALUE_IN_EUROS",
            period=date(2024, 2, 1),
            value=Decimal("99.0"),
            flag="q",
        ),
    ]


def test_transform_should_decode_annual_array_values_and_time_period_dimension() -> None:
    # Arrange
    raw_data = load_fixture("annual_array.json")
    transformer = TradeTransformer()

    # Act
    observations, rejected = transformer.transform(raw_data, DATASET_CODE)

    # Assert
    assert rejected == []
    assert observations == [
        TradeObservation(
            reporter_id="DE",
            partner_id="CN",
            product_id="09011100",
            dataset_code=DATASET_CODE,
            frequency="A",
            flow="2",
            indicator="VALUE_IN_EUROS",
            period=date(2023, 1, 1),
            value=Decimal("9876543210.123456789"),
            flag="e",
        )
    ]


@pytest.mark.parametrize("empty_values", [[], {}])
def test_transform_should_return_empty_results_for_dataset_without_values(
    monthly_dataset: dict[str, Any],
    empty_values: list[Any] | dict[str, Any],
) -> None:
    # Arrange
    monthly_dataset["value"] = empty_values

    # Act
    observations, rejected = TradeTransformer().transform(monthly_dataset, DATASET_CODE)

    # Assert
    assert observations == []
    assert rejected == []


def test_transform_should_skip_null_values_but_keep_zero(
    monthly_dataset: dict[str, Any],
) -> None:
    # Act
    observations, rejected = TradeTransformer().transform(monthly_dataset, DATASET_CODE)

    # Assert
    assert rejected == []
    assert len(observations) == 4
    assert all(observation.value is not None for observation in observations)
    assert observations[1].value == Decimal("0")


def test_transform_should_set_flag_to_none_when_status_is_absent(
    monthly_dataset: dict[str, Any],
) -> None:
    # Arrange
    monthly_dataset.pop("status")
    monthly_dataset["value"] = {"2": 11.5}

    # Act
    observations, rejected = TradeTransformer().transform(monthly_dataset, DATASET_CODE)

    # Assert
    assert rejected == []
    assert len(observations) == 1
    assert observations[0].flag is None


def test_transform_should_quarantine_invalid_numeric_value_with_reference(
    monthly_dataset: dict[str, Any],
) -> None:
    # Arrange
    monthly_dataset["value"] = {"0": "not-a-number"}

    # Act
    observations, rejected = TradeTransformer().transform(monthly_dataset, DATASET_CODE)

    # Assert
    assert observations == []
    assert len(rejected) == 1
    assert rejected[0].reason
    assert rejected[0].raw_ref == "value[0]"


@pytest.mark.parametrize("non_finite_value", ["NaN", "Infinity", "-Infinity"])
def test_transform_should_quarantine_non_finite_numeric_values(
    monthly_dataset: dict[str, Any],
    non_finite_value: str,
) -> None:
    # Arrange
    monthly_dataset["value"] = {"0": non_finite_value}

    # Act
    observations, rejected = TradeTransformer().transform(monthly_dataset, DATASET_CODE)

    # Assert
    assert observations == []
    assert len(rejected) == 1
    assert rejected[0].reason == "Observation value is not finite"
    assert rejected[0].raw_ref == "value[0]"


def test_transform_should_quarantine_invalid_monthly_period(
    monthly_dataset: dict[str, Any],
) -> None:
    # Arrange
    monthly_dataset["dimension"]["time"]["category"]["index"] = {
        "2024-13": 0,
        "2024-02": 1,
    }

    # Act
    observations, rejected = TradeTransformer().transform(monthly_dataset, DATASET_CODE)

    # Assert
    assert len(observations) == 1
    assert observations[0].period == date(2024, 2, 1)
    assert len(rejected) == 3
    assert all("month" in item.reason for item in rejected)
    assert {item.raw_ref for item in rejected} == {"value[0]", "value[2]", "value[4]"}


def test_transform_should_quarantine_unsupported_frequency(
    monthly_dataset: dict[str, Any],
) -> None:
    # Arrange
    monthly_dataset["dimension"]["freq"]["category"]["index"] = {"Q": 0}
    monthly_dataset["value"] = {"0": 12.5}

    # Act
    observations, rejected = TradeTransformer().transform(monthly_dataset, DATASET_CODE)

    # Assert
    assert observations == []
    assert len(rejected) == 1
    assert rejected[0].reason == "Unsupported frequency"
    assert rejected[0].raw_ref == "value[0]"


def test_transform_should_quarantine_negative_and_out_of_range_positions(
    monthly_dataset: dict[str, Any],
) -> None:
    # Arrange
    monthly_dataset["value"] = {"-1": 10, "8": 20}

    # Act
    observations, rejected = TradeTransformer().transform(monthly_dataset, DATASET_CODE)

    # Assert
    assert observations == []
    assert len(rejected) == 2
    assert {item.reason for item in rejected} == {"Invalid observation position"}
    assert {item.raw_ref for item in rejected} == {"value[-1]", "value[8]"}


def test_transform_should_quarantine_invalid_observations_and_keep_valid_ones(
    monthly_dataset: dict[str, Any],
) -> None:
    # Arrange
    monthly_dataset["value"] = {"0": 10.25, "2": "invalid"}

    # Act
    observations, rejected = TradeTransformer().transform(monthly_dataset, DATASET_CODE)

    # Assert
    assert len(observations) == 1
    assert observations[0].value == Decimal("10.25")
    assert len(rejected) == 1
    assert rejected[0].reason
    assert rejected[0].raw_ref == "value[2]"


def test_transform_should_quarantine_values_when_dimension_categories_are_empty(
    monthly_dataset: dict[str, Any],
) -> None:
    # Arrange
    monthly_dataset["dimension"]["partner"]["category"]["index"] = {}
    monthly_dataset["value"] = {"0": 15}

    # Act
    observations, rejected = TradeTransformer().transform(monthly_dataset, DATASET_CODE)

    # Assert
    assert observations == []
    assert len(rejected) == 1
    assert rejected[0].reason == "Empty dimension category"
    assert rejected[0].raw_ref == "value[0]"


@pytest.mark.parametrize("response_class", [None, "table", "dimension"])
def test_transform_should_reject_non_dataset_responses(response_class: str | None) -> None:
    # Arrange
    raw_data = {"class": response_class}

    # Act and assert
    with pytest.raises(ValueError, match="Invalid Eurostat dataset"):
        TradeTransformer().transform(raw_data, DATASET_CODE)


def test_transform_should_reject_dataset_with_incompatible_dimensions(
    monthly_dataset: dict[str, Any],
) -> None:
    # Arrange
    monthly_dataset["dimension"].pop("flow")

    # Act and assert
    with pytest.raises(KeyError, match="flow"):
        TradeTransformer().transform(monthly_dataset, DATASET_CODE)
