from datetime import date
from decimal import Decimal

import pytest
from pydantic import ValidationError

from tradelens_etl.models.trade_observation import TradeObservation


def valid_observation_data() -> dict[str, object]:
    return {
        "reporter_id": "ES",
        "partner_id": "FR",
        "product_id": "090111",
        "dataset_code": "DS-045409",
        "frequency": "M",
        "flow": "1",
        "indicator": "VALUE_IN_EUROS",
        "period": date(2024, 1, 1),
        "value": Decimal("123456789012345678.123456789012345678"),
    }


def test_trade_observation_should_preserve_codes_and_dimensions() -> None:
    # Arrange
    observation_data = valid_observation_data()

    # Act
    observation = TradeObservation(**observation_data)

    # Assert
    assert observation.reporter_id == "ES"
    assert observation.partner_id == "FR"
    assert observation.product_id == "090111"
    assert observation.dataset_code == "DS-045409"
    assert observation.frequency == "M"
    assert observation.flow == "1"
    assert observation.indicator == "VALUE_IN_EUROS"


@pytest.mark.parametrize(
    ("field", "max_length"),
    [
        ("reporter_id", 20),
        ("partner_id", 20),
        ("product_id", 20),
        ("dataset_code", 20),
        ("frequency", 10),
        ("flow", 10),
        ("indicator", 50),
        ("flag", 20),
    ],
)
def test_trade_observation_should_accept_string_fields_at_length_limits(
    field: str,
    max_length: int,
) -> None:
    # Arrange
    field_value = "X" * max_length
    observation_data = valid_observation_data()
    observation_data[field] = field_value

    # Act
    observation = TradeObservation(**observation_data)

    # Assert
    assert getattr(observation, field) == field_value


@pytest.mark.parametrize(
    ("field", "max_length"),
    [
        ("reporter_id", 20),
        ("partner_id", 20),
        ("product_id", 20),
        ("dataset_code", 20),
        ("frequency", 10),
        ("flow", 10),
        ("indicator", 50),
        ("flag", 20),
    ],
)
def test_trade_observation_should_reject_string_fields_over_length_limits(
    field: str,
    max_length: int,
) -> None:
    # Arrange
    observation_data = valid_observation_data()
    observation_data[field] = "X" * (max_length + 1)

    # Act and assert
    with pytest.raises(ValidationError):
        TradeObservation(**observation_data)


@pytest.mark.parametrize(
    "missing_field",
    [
        "reporter_id",
        "partner_id",
        "product_id",
        "dataset_code",
        "frequency",
        "flow",
        "indicator",
        "period",
        "value",
    ],
)
def test_trade_observation_should_require_fields_except_optional_flag(
    missing_field: str,
) -> None:
    # Arrange
    observation_data = valid_observation_data()
    observation_data.pop(missing_field)

    # Act and assert
    with pytest.raises(ValidationError):
        TradeObservation(**observation_data)


@pytest.mark.parametrize(
    "required_field",
    [
        "reporter_id",
        "partner_id",
        "product_id",
        "dataset_code",
        "frequency",
        "flow",
        "indicator",
        "period",
    ],
)
def test_trade_observation_should_reject_null_non_nullable_fields(
    required_field: str,
) -> None:
    # Arrange
    observation_data = valid_observation_data()
    observation_data[required_field] = None

    # Act and assert
    with pytest.raises(ValidationError):
        TradeObservation(**observation_data)


def test_trade_observation_should_parse_iso_date_and_decimal_without_precision_loss() -> None:
    # Arrange
    decimal_value = "123456789012345678.123456789012345678"
    observation_data = valid_observation_data()
    observation_data["period"] = "2024-01-31"
    observation_data["value"] = decimal_value

    # Act
    observation = TradeObservation(**observation_data)

    # Assert
    assert observation.period == date(2024, 1, 31)
    assert observation.value == Decimal(decimal_value)
    assert observation.value.as_tuple() == Decimal(decimal_value).as_tuple()


def test_trade_observation_should_accept_zero_and_nullable_value() -> None:
    # Arrange
    zero_data = valid_observation_data()
    zero_data["value"] = Decimal("0")
    null_data = valid_observation_data()
    null_data["value"] = None

    # Act
    zero_observation = TradeObservation(**zero_data)
    null_observation = TradeObservation(**null_data)

    # Assert
    assert zero_observation.value == Decimal("0")
    assert null_observation.value is None


@pytest.mark.parametrize("invalid_value", ["not-a-number", object()])
def test_trade_observation_should_reject_invalid_numeric_values(
    invalid_value: object,
) -> None:
    # Arrange
    observation_data = valid_observation_data()
    observation_data["value"] = invalid_value

    # Act and assert
    with pytest.raises(ValidationError):
        TradeObservation(**observation_data)


@pytest.mark.parametrize("invalid_period", ["not-a-date", "2024-02-30"])
def test_trade_observation_should_reject_invalid_dates(invalid_period: str) -> None:
    # Arrange
    observation_data = valid_observation_data()
    observation_data["period"] = invalid_period

    # Act and assert
    with pytest.raises(ValidationError):
        TradeObservation(**observation_data)


def test_trade_observation_should_default_flag_to_none_and_accept_explicit_none() -> None:
    # Arrange
    observation_data = valid_observation_data()

    # Act
    default_flag_observation = TradeObservation(**observation_data)
    explicit_null_observation = TradeObservation(**observation_data, flag=None)

    # Assert
    assert default_flag_observation.flag is None
    assert explicit_null_observation.flag is None


def test_trade_observation_should_convert_to_dictionary_with_model_dump() -> None:
    # Arrange
    observation_data = valid_observation_data()
    observation = TradeObservation(**observation_data, flag="p")

    # Act
    dumped_observation = observation.model_dump()

    # Assert
    assert dumped_observation == {
        **observation_data,
        "period": date(2024, 1, 1),
        "value": Decimal("123456789012345678.123456789012345678"),
        "flag": "p",
    }
