import pytest
from pydantic import ValidationError

from tradelens_etl.models.quarantine import Quarantine


def test_quarantine_should_preserve_reason_and_raw_reference() -> None:
    # Arrange
    quarantine_data = {
        "reason": "Invalid trade value",
        "raw_ref": "value[12]",
    }

    # Act
    quarantine = Quarantine(**quarantine_data)

    # Assert
    assert quarantine.reason == "Invalid trade value"
    assert quarantine.raw_ref == "value[12]"


@pytest.mark.parametrize("field", ["reason", "raw_ref"])
def test_quarantine_should_reject_empty_required_values(field: str) -> None:
    # Arrange
    quarantine_data = {"reason": "Invalid value", "raw_ref": "value[0]"}
    quarantine_data[field] = ""

    # Act and assert
    with pytest.raises(ValidationError):
        Quarantine(**quarantine_data)


@pytest.mark.parametrize("missing_field", ["reason", "raw_ref"])
def test_quarantine_should_require_all_fields(missing_field: str) -> None:
    # Arrange
    quarantine_data = {"reason": "Invalid value", "raw_ref": "value[0]"}
    quarantine_data.pop(missing_field)

    # Act and assert
    with pytest.raises(ValidationError):
        Quarantine(**quarantine_data)


def test_quarantine_should_accept_one_character_values_at_minimum_length() -> None:
    # Arrange
    quarantine_data = {"reason": "x", "raw_ref": "r"}

    # Act
    quarantine = Quarantine(**quarantine_data)

    # Assert
    assert quarantine.reason == "x"
    assert quarantine.raw_ref == "r"


def test_quarantine_should_convert_to_dictionary_with_model_dump() -> None:
    # Arrange
    quarantine = Quarantine(reason="Invalid trade value", raw_ref="value[12]")

    # Act
    dumped_quarantine = quarantine.model_dump()

    # Assert
    assert dumped_quarantine == {
        "reason": "Invalid trade value",
        "raw_ref": "value[12]",
    }
