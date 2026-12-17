from uuid import uuid4

import psycopg
import pytest

from tradelens_etl.models.product import Product
from tradelens_etl.repositories.product_repository import ProductRepository


def _product_id() -> str:
    return f"P{uuid4().hex[:19]}"


def _fetch_product(connection: psycopg.Connection, product_id: str) -> tuple | None:
    with connection.cursor() as cursor:
        cursor.execute(
            """
            SELECT id, name, description
            FROM tradelens.product
            WHERE id = %s
            """,
            (product_id,),
        )
        return cursor.fetchone()


def _product_count(connection: psycopg.Connection) -> int:
    with connection.cursor() as cursor:
        cursor.execute("SELECT COUNT(*) FROM tradelens.product")
        return cursor.fetchone()[0]


def test_save_batch_should_insert_product_with_all_fields(
    writer_connection: psycopg.Connection,
) -> None:
    # Arrange
    product = Product(
        id=_product_id(),
        name="Coffee",
        description="Coffee, not roasted",
    )
    repository = ProductRepository(writer_connection)

    # Act
    repository.save_batch([product])

    # Assert
    assert _fetch_product(writer_connection, product.id) == (
        product.id,
        product.name,
        product.description,
    )


def test_save_batch_should_insert_multiple_products(
    writer_connection: psycopg.Connection,
) -> None:
    # Arrange
    products = [
        Product(id=_product_id(), name="Coffee", description="Coffee, not roasted"),
        Product(id=_product_id(), name="Tea", description="Tea leaves"),
    ]
    repository = ProductRepository(writer_connection)

    # Act
    repository.save_batch(products)

    # Assert
    assert {
        product_id: _fetch_product(writer_connection, product_id)
        for product_id in (product.id for product in products)
    } == {
        product.id: (product.id, product.name, product.description)
        for product in products
    }


def test_save_batch_should_preserve_leading_zeros_in_product_code(
    writer_connection: psycopg.Connection,
) -> None:
    # Arrange
    product = Product(id="090111", name="Coffee", description="Coffee, not roasted")
    repository = ProductRepository(writer_connection)

    # Act
    repository.save_batch([product])

    # Assert
    assert _fetch_product(writer_connection, product.id) == (
        "090111",
        product.name,
        product.description,
    )


def test_save_batch_should_leave_product_table_unchanged_for_empty_input(
    writer_connection: psycopg.Connection,
) -> None:
    # Arrange
    repository = ProductRepository(writer_connection)
    count_before = _product_count(writer_connection)

    # Act
    repository.save_batch([])

    # Assert
    assert _product_count(writer_connection) == count_before


def test_save_batch_should_ignore_duplicate_product_without_overwriting_existing_data(
    writer_connection: psycopg.Connection,
) -> None:
    # Arrange
    product_id = _product_id()
    repository = ProductRepository(writer_connection)
    original = Product(id=product_id, name="Coffee", description="Original description")
    conflicting = Product(id=product_id, name="Different product", description="New description")
    repository.save_batch([original])

    # Act
    repository.save_batch([conflicting])

    # Assert
    assert _fetch_product(writer_connection, product_id) == (
        product_id,
        original.name,
        original.description,
    )
    assert _product_count(writer_connection) == 1


@pytest.mark.parametrize("null_column", ["name", "description"])
def test_product_table_should_enforce_not_null_constraints(
    writer_connection: psycopg.Connection,
    null_column: str,
) -> None:
    # Arrange
    values = {
        "id": _product_id(),
        "name": "Coffee",
        "description": "Coffee, not roasted",
    }
    values[null_column] = None

    # Act and assert
    with pytest.raises(psycopg.errors.NotNullViolation):
        with writer_connection.transaction():
            with writer_connection.cursor() as cursor:
                cursor.execute(
                    """
                    INSERT INTO tradelens.product (id, name, description)
                    VALUES (%(id)s, %(name)s, %(description)s)
                    """,
                    values,
                )


def test_save_batch_should_roll_back_valid_rows_when_a_later_row_violates_database_length(
    writer_connection: psycopg.Connection,
) -> None:
    # Arrange
    valid_product = Product(
        id=_product_id(),
        name="Coffee",
        description="Coffee, not roasted",
    )
    invalid_product = Product.model_construct(
        id="P" * 21,
        name="Invalid identifier",
        description="Longer than the database column permits",
    )
    repository = ProductRepository(writer_connection)

    # Act
    with pytest.raises(psycopg.errors.StringDataRightTruncation):
        with writer_connection.transaction():
            repository.save_batch([valid_product, invalid_product])

    # Assert
    assert _fetch_product(writer_connection, valid_product.id) is None


def test_repository_should_work_with_the_etl_writer_permissions(
    writer_connection: psycopg.Connection,
) -> None:
    # Arrange
    product = Product(id=_product_id(), name="Coffee", description="Coffee, not roasted")
    repository = ProductRepository(writer_connection)
    with writer_connection.cursor() as cursor:
        cursor.execute(
            """
            SELECT current_user,
                   has_table_privilege(current_user, 'tradelens.product', 'SELECT'),
                   has_table_privilege(current_user, 'tradelens.product', 'INSERT')
            """
        )
        role, can_select, can_insert = cursor.fetchone()

    # Act
    repository.save_batch([product])

    # Assert
    assert role == "tradelens_writer"
    assert can_select is True
    assert can_insert is True
    assert _fetch_product(writer_connection, product.id) == (
        product.id,
        product.name,
        product.description,
    )
