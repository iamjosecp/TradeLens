import pytest
from pydantic import ValidationError

from tradelens_etl.models.product import Product


def test_product_should_preserve_fields_and_leading_zeroes() -> None:
    # Arrange
    product_data = {
        "id": "0901",
        "name": "Coffee",
        "description": "Coffee, not roasted",
    }

    # Act
    product = Product(**product_data)

    # Assert
    assert product.id == "0901"
    assert product.name == "Coffee"
    assert product.description == "Coffee, not roasted"


def test_product_should_accept_identifier_at_maximum_length() -> None:
    # Arrange
    product_id = "0" * 20

    # Act
    product = Product(id=product_id, name="Item", description="An item")

    # Assert
    assert product.id == product_id


@pytest.mark.parametrize("product_id", ["", "X" * 21])
def test_product_should_reject_empty_or_oversized_identifier(product_id: str) -> None:
    # Arrange
    product_data = {"id": product_id, "name": "Coffee", "description": "Coffee"}

    # Act and assert
    with pytest.raises(ValidationError):
        Product(**product_data)


def test_product_should_reject_empty_name() -> None:
    # Arrange
    product_data = {"id": "0901", "name": "", "description": "Coffee"}

    # Act and assert
    with pytest.raises(ValidationError):
        Product(**product_data)


@pytest.mark.parametrize("missing_field", ["id", "name", "description"])
def test_product_should_require_all_fields(missing_field: str) -> None:
    # Arrange
    product_data = {"id": "0901", "name": "Coffee", "description": "Coffee"}
    product_data.pop(missing_field)

    # Act and assert
    with pytest.raises(ValidationError):
        Product(**product_data)


def test_product_should_convert_to_dictionary_with_model_dump() -> None:
    # Arrange
    product = Product(id="0901", name="Coffee", description="Coffee")

    # Act
    dumped_product = product.model_dump()

    # Assert
    assert dumped_product == {
        "id": "0901",
        "name": "Coffee",
        "description": "Coffee",
    }
