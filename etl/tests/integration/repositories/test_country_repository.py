from uuid import uuid4

import psycopg
import pytest

from tradelens_etl.models.country import Country
from tradelens_etl.repositories.country_repository import CountryRepository


def _country_id() -> str:
    return f"C{uuid4().hex[:19]}"


def _fetch_country(connection: psycopg.Connection, country_id: str) -> tuple | None:
    with connection.cursor() as cursor:
        cursor.execute(
            """
            SELECT id, name, description
            FROM tradelens.country
            WHERE id = %s
            """,
            (country_id,),
        )
        return cursor.fetchone()


def _country_count(connection: psycopg.Connection) -> int:
    with connection.cursor() as cursor:
        cursor.execute("SELECT COUNT(*) FROM tradelens.country")
        return cursor.fetchone()[0]


def test_save_batch_should_insert_country_with_all_fields(
    writer_connection: psycopg.Connection,
) -> None:
    # Arrange
    country = Country(
        id=_country_id(),
        name="Spain",
        description="Kingdom of Spain",
    )
    repository = CountryRepository(writer_connection)

    # Act
    repository.save_batch([country])

    # Assert
    assert _fetch_country(writer_connection, country.id) == (
        country.id,
        country.name,
        country.description,
    )


def test_save_batch_should_insert_multiple_countries(
    writer_connection: psycopg.Connection,
) -> None:
    # Arrange
    countries = [
        Country(id=_country_id(), name="Spain", description="Kingdom of Spain"),
        Country(id=_country_id(), name="France", description="French Republic"),
    ]
    repository = CountryRepository(writer_connection)

    # Act
    repository.save_batch(countries)

    # Assert
    assert {
        country_id: _fetch_country(writer_connection, country_id)
        for country_id in (country.id for country in countries)
    } == {
        country.id: (country.id, country.name, country.description)
        for country in countries
    }


def test_save_batch_should_leave_country_table_unchanged_for_empty_input(
    writer_connection: psycopg.Connection,
) -> None:
    # Arrange
    repository = CountryRepository(writer_connection)
    count_before = _country_count(writer_connection)

    # Act
    repository.save_batch([])

    # Assert
    assert _country_count(writer_connection) == count_before


def test_save_batch_should_ignore_duplicate_country_without_overwriting_existing_data(
    writer_connection: psycopg.Connection,
) -> None:
    # Arrange
    country_id = _country_id()
    repository = CountryRepository(writer_connection)
    original = Country(id=country_id, name="Spain", description="Original description")
    conflicting = Country(id=country_id, name="Different name", description="New description")
    repository.save_batch([original])

    # Act
    repository.save_batch([conflicting])

    # Assert
    assert _fetch_country(writer_connection, country_id) == (
        country_id,
        original.name,
        original.description,
    )
    assert _country_count(writer_connection) == 1


@pytest.mark.parametrize("null_column", ["name", "description"])
def test_country_table_should_enforce_not_null_constraints(
    writer_connection: psycopg.Connection,
    null_column: str,
) -> None:
    # Arrange
    country_id = _country_id()
    values = {
        "id": country_id,
        "name": "Spain",
        "description": "Kingdom of Spain",
    }
    values[null_column] = None

    # Act and assert
    with pytest.raises(psycopg.errors.NotNullViolation):
        with writer_connection.transaction():
            with writer_connection.cursor() as cursor:
                cursor.execute(
                    """
                    INSERT INTO tradelens.country (id, name, description)
                    VALUES (%(id)s, %(name)s, %(description)s)
                    """,
                    values,
                )


def test_save_batch_should_roll_back_valid_rows_when_a_later_row_violates_database_length(
    writer_connection: psycopg.Connection,
) -> None:
    # Arrange
    valid_country = Country(
        id=_country_id(),
        name="Spain",
        description="Kingdom of Spain",
    )
    invalid_country = Country.model_construct(
        id="C" * 21,
        name="Invalid identifier",
        description="Longer than the database column permits",
    )
    repository = CountryRepository(writer_connection)

    # Act
    with pytest.raises(psycopg.errors.StringDataRightTruncation):
        with writer_connection.transaction():
            repository.save_batch([valid_country, invalid_country])

    # Assert
    assert _fetch_country(writer_connection, valid_country.id) is None


def test_repository_should_work_with_the_etl_writer_permissions(
    writer_connection: psycopg.Connection,
) -> None:
    # Arrange
    country = Country(id=_country_id(), name="Spain", description="Kingdom of Spain")
    repository = CountryRepository(writer_connection)
    with writer_connection.cursor() as cursor:
        cursor.execute(
            """
            SELECT current_user,
                   has_table_privilege(current_user, 'tradelens.country', 'SELECT'),
                   has_table_privilege(current_user, 'tradelens.country', 'INSERT')
            """
        )
        role, can_select, can_insert = cursor.fetchone()

    # Act
    repository.save_batch([country])

    # Assert
    assert role == "tradelens_writer"
    assert can_select is True
    assert can_insert is True
    assert _fetch_country(writer_connection, country.id) == (
        country.id,
        country.name,
        country.description,
    )
