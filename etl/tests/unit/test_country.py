import pytest
from pydantic import ValidationError

from tradelens_etl.models.country import Country


def test_country_should_preserve_identifier_name_and_description() -> None:
    # Arrange
    country_data = {
        "id": "ES",
        "name": "Spain",
        "description": "Kingdom of Spain",
    }

    # Act
    country = Country(**country_data)

    # Assert
    assert country.id == "ES"
    assert country.name == "Spain"
    assert country.description == "Kingdom of Spain"


@pytest.mark.parametrize("country_id", ["", "X" * 21])
def test_country_should_reject_empty_or_oversized_identifier(country_id: str) -> None:
    # Arrange
    country_data = {"id": country_id, "name": "Spain", "description": "Spain"}

    # Act and assert
    with pytest.raises(ValidationError):
        Country(**country_data)


@pytest.mark.parametrize("name", ["", "N" * 101])
def test_country_should_reject_empty_or_oversized_name(name: str) -> None:
    # Arrange
    country_data = {"id": "ES", "name": name, "description": "Spain"}

    # Act and assert
    with pytest.raises(ValidationError):
        Country(**country_data)


def test_country_should_accept_identifier_and_name_at_length_limits() -> None:
    # Arrange
    country_id = "I" * 20
    name = "N" * 100

    # Act
    country = Country(id=country_id, name=name, description="Boundary values")

    # Assert
    assert country.id == country_id
    assert country.name == name


@pytest.mark.parametrize("missing_field", ["id", "name", "description"])
def test_country_should_require_all_fields(missing_field: str) -> None:
    # Arrange
    country_data = {"id": "ES", "name": "Spain", "description": "Spain"}
    country_data.pop(missing_field)

    # Act and assert
    with pytest.raises(ValidationError):
        Country(**country_data)


def test_country_should_convert_to_dictionary_with_model_dump() -> None:
    # Arrange
    country = Country(id="ES", name="Spain", description="Kingdom of Spain")

    # Act
    dumped_country = country.model_dump()

    # Assert
    assert dumped_country == {
        "id": "ES",
        "name": "Spain",
        "description": "Kingdom of Spain",
    }
