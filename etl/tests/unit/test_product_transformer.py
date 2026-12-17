import json
from pathlib import Path
from typing import Any

import pytest
from pydantic import ValidationError

from tradelens_etl.models.product import Product
from tradelens_etl.transformers.product_transformer import ProductTransformer

EUROSTAT_FIXTURE = Path(__file__).resolve().parents[1] / "fixtures" / "eurostat" / "monthly_sparse_object.json"


def load_eurostat_fixture() -> dict[str, Any]:
    return json.loads(EUROSTAT_FIXTURE.read_text(encoding="utf-8"))


def test_transform_should_map_product_from_eurostat_fixture() -> None:
    # Arrange
    raw_data = load_eurostat_fixture()

    # Act
    products = ProductTransformer().transform(raw_data)

    # Assert
    assert products == [Product(id="090111", name="Coffee", description="Coffee")]
    assert all(isinstance(product, Product) for product in products)


def test_transform_should_map_multiple_products_and_preserve_leading_zeroes() -> None:
    # Arrange
    raw_data = load_eurostat_fixture()
    raw_data["dimension"]["product"]["category"]["index"] = {
        "0901": 0,
        "001234": 1,
    }
    raw_data["dimension"]["product"]["category"]["label"] = {
        "0901": "Coffee",
        "001234": "Tea",
    }

    # Act
    products = ProductTransformer().transform(raw_data)

    # Assert
    assert products == [
        Product(id="0901", name="Coffee", description="Coffee"),
        Product(id="001234", name="Tea", description="Tea"),
    ]
    assert all(isinstance(product, Product) for product in products)


def test_transform_should_preserve_product_code_name_description_and_unicode() -> None:
    # Arrange
    raw_data = load_eurostat_fixture()
    label = "Café & cacao 🍫"
    raw_data["dimension"]["product"]["category"]["label"] = {"090111": label}

    # Act
    products = ProductTransformer().transform(raw_data)

    # Assert
    assert products == [Product(id="090111", name=label, description=label)]


def test_transform_should_truncate_product_name_and_keep_full_description() -> None:
    # Arrange
    raw_data = load_eurostat_fixture()
    long_label = "P" * 200
    raw_data["dimension"]["product"]["category"]["label"] = {"090111": long_label}

    # Act
    products = ProductTransformer().transform(raw_data)

    # Assert
    assert products == [Product(id="090111", name=long_label[:150], description=long_label)]


def test_transform_should_return_empty_list_for_empty_catalog() -> None:
    # Arrange
    raw_data = load_eurostat_fixture()
    raw_data["dimension"]["product"]["category"]["label"] = {}

    # Act
    products = ProductTransformer().transform(raw_data)

    # Assert
    assert products == []


@pytest.mark.parametrize(
    ("missing_dimension", "missing_field"),
    [(True, False), (False, True)],
)
def test_transform_should_detect_incomplete_product_dimension(
    missing_dimension: bool,
    missing_field: bool,
) -> None:
    # Arrange
    raw_data = load_eurostat_fixture()
    if missing_dimension:
        raw_data["dimension"].pop("product")
    elif missing_field:
        raw_data["dimension"]["product"]["category"].pop("label")

    # Act and assert
    with pytest.raises(KeyError):
        ProductTransformer().transform(raw_data)


@pytest.mark.parametrize("invalid_product_id", ["", "X" * 21])
def test_transform_should_reject_product_identifiers_outside_model_constraints(
    invalid_product_id: str,
) -> None:
    # Arrange
    raw_data = load_eurostat_fixture()
    raw_data["dimension"]["product"]["category"]["label"] = {
        invalid_product_id: "Coffee"
    }

    # Act and assert
    with pytest.raises(ValidationError):
        ProductTransformer().transform(raw_data)


def test_transform_should_reject_label_incompatible_with_product_model() -> None:
    # Arrange
    raw_data = load_eurostat_fixture()
    raw_data["dimension"]["product"]["category"]["label"] = {"090111": ""}

    # Act and assert
    with pytest.raises(ValidationError):
        ProductTransformer().transform(raw_data)
