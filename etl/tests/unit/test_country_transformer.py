import json
from pathlib import Path
from typing import Any

import pytest
from pydantic import ValidationError

from tradelens_etl.models.country import Country
from tradelens_etl.transformers.country_transformer import CountryTransformer

EUROSTAT_FIXTURE = Path(__file__).resolve().parents[1] / "fixtures" / "eurostat" / "monthly_sparse_object.json"


def load_eurostat_fixture() -> dict[str, Any]:
    return json.loads(EUROSTAT_FIXTURE.read_text(encoding="utf-8"))


def test_transform_should_map_reporter_and_partner_countries() -> None:
    # Arrange
    raw_data = load_eurostat_fixture()

    # Act
    countries = CountryTransformer().transform(raw_data)

    # Assert
    assert countries == [
        Country(id="FR", name="France", description="France"),
        Country(id="US", name="United States", description="United States"),
        Country(id="ES", name="Spain", description="Spain"),
    ]
    assert all(isinstance(country, Country) for country in countries)


def test_transform_should_map_reporters_when_partner_dimension_is_empty() -> None:
    # Arrange
    raw_data = load_eurostat_fixture()
    raw_data["dimension"]["partner"]["category"]["label"] = {}

    # Act
    countries = CountryTransformer().transform(raw_data)

    # Assert
    assert countries == [Country(id="ES", name="Spain", description="Spain")]


def test_transform_should_map_partners_when_reporter_dimension_is_empty() -> None:
    # Arrange
    raw_data = load_eurostat_fixture()
    raw_data["dimension"]["reporter"]["category"]["label"] = {}

    # Act
    countries = CountryTransformer().transform(raw_data)

    # Assert
    assert countries == [
        Country(id="FR", name="France", description="France"),
        Country(id="US", name="United States", description="United States"),
    ]


def test_transform_should_keep_one_country_and_prioritize_reporter_label_for_duplicate_code() -> None:
    # Arrange
    raw_data = load_eurostat_fixture()
    raw_data["dimension"]["reporter"]["category"]["label"] = {
        "FR": "Reporter France label",
        "ES": "Spain",
    }

    # Act
    countries = CountryTransformer().transform(raw_data)

    # Assert
    assert [country.id for country in countries] == ["FR", "US", "ES"]
    assert countries[0] == Country(
        id="FR",
        name="Reporter France label",
        description="Reporter France label",
    )


def test_transform_should_preserve_country_code_names_descriptions_and_unicode() -> None:
    # Arrange
    raw_data = load_eurostat_fixture()
    raw_data["dimension"]["reporter"]["category"]["label"] = {"CI": "Côte d’Ivoire 🇨🇮"}
    raw_data["dimension"]["partner"]["category"]["label"] = {}

    # Act
    countries = CountryTransformer().transform(raw_data)

    # Assert
    assert countries == [
        Country(id="CI", name="Côte d’Ivoire 🇨🇮", description="Côte d’Ivoire 🇨🇮")
    ]


def test_transform_should_return_empty_list_when_both_country_dimensions_are_empty() -> None:
    # Arrange
    raw_data = load_eurostat_fixture()
    raw_data["dimension"]["reporter"]["category"]["label"] = {}
    raw_data["dimension"]["partner"]["category"]["label"] = {}

    # Act
    countries = CountryTransformer().transform(raw_data)

    # Assert
    assert countries == []


def test_transform_should_truncate_country_name_and_keep_full_description() -> None:
    # Arrange
    raw_data = load_eurostat_fixture()
    long_label = "C" * 180
    raw_data["dimension"]["reporter"]["category"]["label"] = {"ES": long_label}
    raw_data["dimension"]["partner"]["category"]["label"] = {}

    # Act
    countries = CountryTransformer().transform(raw_data)

    # Assert
    assert countries == [Country(id="ES", name=long_label[:150], description=long_label)]


@pytest.mark.parametrize(
    ("missing_dimension", "missing_field"),
    [("reporter", None), ("partner", "label")],
)
def test_transform_should_detect_incomplete_country_dimensions(
    missing_dimension: str,
    missing_field: str | None,
) -> None:
    # Arrange
    raw_data = load_eurostat_fixture()
    if missing_field is None:
        raw_data["dimension"].pop(missing_dimension)
    else:
        raw_data["dimension"][missing_dimension]["category"].pop(missing_field)

    # Act and assert
    with pytest.raises(KeyError):
        CountryTransformer().transform(raw_data)


def test_transform_should_reject_country_identifier_longer_than_model_limit() -> None:
    # Arrange
    raw_data = load_eurostat_fixture()
    invalid_country_code = "X" * 21
    raw_data["dimension"]["reporter"]["category"]["label"] = {
        invalid_country_code: "Example country"
    }
    raw_data["dimension"]["partner"]["category"]["label"] = {}

    # Act and assert
    with pytest.raises(ValidationError):
        CountryTransformer().transform(raw_data)


def test_transform_should_reject_country_label_exceeding_model_name_limit() -> None:
    # Arrange
    raw_data = load_eurostat_fixture()
    raw_data["dimension"]["reporter"]["category"]["label"] = {"ES": "N" * 101}
    raw_data["dimension"]["partner"]["category"]["label"] = {}

    # Act and assert
    with pytest.raises(ValidationError):
        CountryTransformer().transform(raw_data)
