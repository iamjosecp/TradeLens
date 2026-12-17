from dataclasses import dataclass
from datetime import date
from decimal import Decimal
from uuid import uuid4

import psycopg
import pytest
from psycopg.rows import dict_row

from tradelens_etl.database.connection import get_connection
from tradelens_etl.models.country import Country
from tradelens_etl.models.product import Product
from tradelens_etl.models.trade_observation import TradeObservation
from tradelens_etl.repositories.country_repository import CountryRepository
from tradelens_etl.repositories.ingestion_run_repository import IngestionRunRepository
from tradelens_etl.repositories.product_repository import ProductRepository
from tradelens_etl.repositories.trade_observation_repository import TradeObservationRepository


@dataclass(frozen=True)
class ReferenceData:
    run_id: int
    second_run_id: int
    reporter_id: str
    second_reporter_id: str
    partner_id: str
    second_partner_id: str
    product_id: str
    second_product_id: str


def _unique_code(prefix: str) -> str:
    return f"{prefix}{uuid4().hex[:19]}"


def _create_run(connection: psycopg.Connection) -> int:
    return IngestionRunRepository(connection).create_run(
        source="EUROSTAT",
        dataset_code="DS-045409",
        source_url=f"https://example.test/eurostat/{uuid4().hex}",
        query_hash=uuid4().hex,
        status="RUNNING",
    )


def _create_reference_data(connection: psycopg.Connection) -> ReferenceData:
    reporter_id = _unique_code("C")
    second_reporter_id = _unique_code("C")
    partner_id = _unique_code("C")
    second_partner_id = _unique_code("C")
    product_id = _unique_code("P")
    second_product_id = _unique_code("P")

    CountryRepository(connection).save_batch(
        [
            Country(id=reporter_id, name="Reporter One", description="Reporter One"),
            Country(id=second_reporter_id, name="Reporter Two", description="Reporter Two"),
            Country(id=partner_id, name="Partner One", description="Partner One"),
            Country(id=second_partner_id, name="Partner Two", description="Partner Two"),
        ]
    )
    ProductRepository(connection).save_batch(
        [
            Product(id=product_id, name="Product One", description="Product One"),
            Product(id=second_product_id, name="Product Two", description="Product Two"),
        ]
    )

    return ReferenceData(
        run_id=_create_run(connection),
        second_run_id=_create_run(connection),
        reporter_id=reporter_id,
        second_reporter_id=second_reporter_id,
        partner_id=partner_id,
        second_partner_id=second_partner_id,
        product_id=product_id,
        second_product_id=second_product_id,
    )


def _observation(
    references: ReferenceData,
    **overrides: object,
) -> TradeObservation:
    values: dict[str, object] = {
        "reporter_id": references.reporter_id,
        "partner_id": references.partner_id,
        "product_id": references.product_id,
        "dataset_code": "DS-045409",
        "frequency": "M",
        "flow": "1",
        "indicator": "VALUE_IN_EUROS",
        "period": date(2024, 1, 1),
        "value": Decimal("123.456789012345678901"),
        "flag": None,
    }
    values.update(overrides)
    return TradeObservation(**values)


def _fetch_observation(
    connection: psycopg.Connection,
    observation: TradeObservation,
) -> dict[str, object] | None:
    with connection.cursor(row_factory=dict_row) as cursor:
        cursor.execute(
            """
            SELECT id, run_id, reporter_id, partner_id, product_id, dataset_code,
                   frequency, flow, indicator, period, value, flag
            FROM tradelens.trade_observation
            WHERE dataset_code = %s
              AND frequency = %s
              AND reporter_id = %s
              AND partner_id = %s
              AND product_id = %s
              AND flow = %s
              AND indicator = %s
              AND period = %s
            """,
            (
                observation.dataset_code,
                observation.frequency,
                observation.reporter_id,
                observation.partner_id,
                observation.product_id,
                observation.flow,
                observation.indicator,
                observation.period,
            ),
        )
        return cursor.fetchone()


def _fetch_anchor_rows(
    connection: psycopg.Connection,
    observation: TradeObservation,
) -> list[dict[str, object]]:
    with connection.cursor(row_factory=dict_row) as cursor:
        cursor.execute(
            """
            SELECT id, run_id, period, value, flag
            FROM tradelens.trade_observation
            WHERE dataset_code = %s
              AND frequency = %s
              AND reporter_id = %s
              AND partner_id = %s
              AND product_id = %s
              AND flow = %s
              AND indicator = %s
            ORDER BY period
            """,
            (
                observation.dataset_code,
                observation.frequency,
                observation.reporter_id,
                observation.partner_id,
                observation.product_id,
                observation.flow,
                observation.indicator,
            ),
        )
        return cursor.fetchall()


def _count_observations_for_run(connection: psycopg.Connection, run_id: int) -> int:
    with connection.cursor() as cursor:
        cursor.execute(
            "SELECT COUNT(*) FROM tradelens.trade_observation WHERE run_id = %s",
            (run_id,),
        )
        return cursor.fetchone()[0]


def _insert_observation_directly(
    connection: psycopg.Connection,
    run_id: int,
    observation: TradeObservation,
) -> None:
    with connection.cursor() as cursor:
        cursor.execute(
            """
            INSERT INTO tradelens.trade_observation (
                run_id, reporter_id, partner_id, product_id, dataset_code,
                frequency, flow, indicator, period, value, flag
            )
            VALUES (
                %(run_id)s, %(reporter_id)s, %(partner_id)s, %(product_id)s,
                %(dataset_code)s, %(frequency)s, %(flow)s, %(indicator)s,
                %(period)s, %(value)s, %(flag)s
            )
            """,
            {"run_id": run_id, **observation.model_dump()},
        )


def test_save_batch_should_insert_observation_and_preserve_all_attributes(
    writer_connection: psycopg.Connection,
) -> None:
    # Arrange
    references = _create_reference_data(writer_connection)
    value = Decimal("123456789012345678.123456789012345678")
    observation = _observation(
        references,
        period=date(2024, 2, 1),
        value=value,
        flag="p",
    )
    repository = TradeObservationRepository(writer_connection)

    # Act
    records_inserted, records_updated = repository.save_batch(
        references.run_id,
        [observation],
    )

    # Assert
    row = _fetch_observation(writer_connection, observation)
    assert (records_inserted, records_updated) == (1, 0)
    assert row is not None
    assert row["id"] > 0
    assert row["run_id"] == references.run_id
    assert row["reporter_id"] == observation.reporter_id
    assert row["partner_id"] == observation.partner_id
    assert row["product_id"] == observation.product_id
    assert row["dataset_code"] == observation.dataset_code
    assert row["frequency"] == observation.frequency
    assert row["flow"] == observation.flow
    assert row["indicator"] == observation.indicator
    assert row["period"] == observation.period
    assert row["value"].as_tuple() == value.as_tuple()
    assert row["flag"] == "p"


def test_save_batch_should_insert_multiple_observations_including_zero_and_null_flag(
    writer_connection: psycopg.Connection,
) -> None:
    # Arrange
    references = _create_reference_data(writer_connection)
    observations = [
        _observation(references, period=date(2024, 1, 1), value=Decimal("0")),
        _observation(
            references,
            period=date(2024, 2, 1),
            value=Decimal("42.125"),
            flag="e",
        ),
    ]
    repository = TradeObservationRepository(writer_connection)

    # Act
    counts = repository.save_batch(references.run_id, observations)

    # Assert
    assert counts == (2, 0)
    assert _count_observations_for_run(writer_connection, references.run_id) == 2
    rows = [_fetch_observation(writer_connection, observation) for observation in observations]
    assert [row["period"] for row in rows] == [date(2024, 1, 1), date(2024, 2, 1)]
    assert [row["value"] for row in rows] == [Decimal("0"), Decimal("42.125")]
    assert [row["flag"] for row in rows] == [None, "e"]


def test_save_batch_should_return_zero_counts_for_empty_input(
    writer_connection: psycopg.Connection,
) -> None:
    # Arrange
    repository = TradeObservationRepository(writer_connection)
    with writer_connection.cursor() as cursor:
        cursor.execute("SELECT COUNT(*) FROM tradelens.trade_observation")
        count_before = cursor.fetchone()[0]

    # Act
    counts = repository.save_batch(10**18, [])

    # Assert
    with writer_connection.cursor() as cursor:
        cursor.execute("SELECT COUNT(*) FROM tradelens.trade_observation")
        count_after = cursor.fetchone()[0]
    assert counts == (0, 0)
    assert count_after == count_before


def test_save_batch_should_be_idempotent_for_an_identical_observation(
    writer_connection: psycopg.Connection,
) -> None:
    # Arrange
    references = _create_reference_data(writer_connection)
    observation = _observation(references)
    repository = TradeObservationRepository(writer_connection)
    first_counts = repository.save_batch(references.run_id, [observation])
    original_row = _fetch_observation(writer_connection, observation)

    # Act
    repeated_counts = repository.save_batch(references.second_run_id, [observation])

    # Assert
    repeated_row = _fetch_observation(writer_connection, observation)
    assert first_counts == (1, 0)
    assert repeated_counts == (0, 0)
    assert original_row is not None
    assert repeated_row is not None
    assert repeated_row["id"] == original_row["id"]
    assert repeated_row["run_id"] == references.run_id
    assert _count_observations_for_run(writer_connection, references.run_id) == 1


def test_save_batch_should_be_idempotent_for_a_repeated_import_set(
    writer_connection: psycopg.Connection,
) -> None:
    # Arrange
    references = _create_reference_data(writer_connection)
    observations = [
        _observation(references, period=date(2024, month, 1), value=Decimal(month))
        for month in (1, 2, 3)
    ]
    repository = TradeObservationRepository(writer_connection)
    first_counts = repository.save_batch(references.run_id, observations)
    original_rows = _fetch_anchor_rows(writer_connection, observations[0])

    # Act
    repeated_counts = repository.save_batch(references.second_run_id, observations)

    # Assert
    repeated_rows = _fetch_anchor_rows(writer_connection, observations[0])
    assert first_counts == (3, 0)
    assert repeated_counts == (0, 0)
    assert [(row["id"], row["run_id"]) for row in repeated_rows] == [
        (row["id"], references.run_id) for row in original_rows
    ]
    assert len(repeated_rows) == 3


def test_save_batch_should_update_existing_value_and_flag_without_replacing_id(
    writer_connection: psycopg.Connection,
) -> None:
    # Arrange
    references = _create_reference_data(writer_connection)
    original = _observation(references, value=Decimal("10.25"), flag=None)
    repository = TradeObservationRepository(writer_connection)
    repository.save_batch(references.run_id, [original])
    original_row = _fetch_observation(writer_connection, original)
    updated = original.model_copy(update={"value": Decimal("99.875"), "flag": "q"})

    # Act
    counts = repository.save_batch(references.second_run_id, [updated])

    # Assert
    updated_row = _fetch_observation(writer_connection, updated)
    assert counts == (0, 1)
    assert original_row is not None
    assert updated_row is not None
    assert updated_row["id"] == original_row["id"]
    assert updated_row["run_id"] == references.second_run_id
    assert updated_row["value"] == Decimal("99.875")
    assert updated_row["flag"] == "q"
    assert _count_observations_for_run(writer_connection, references.second_run_id) == 1


@pytest.mark.parametrize(
    ("initial_flag", "updated_flag"),
    [(None, "p"), ("p", None)],
)
def test_save_batch_should_update_flag_between_null_and_text(
    writer_connection: psycopg.Connection,
    initial_flag: str | None,
    updated_flag: str | None,
) -> None:
    # Arrange
    references = _create_reference_data(writer_connection)
    original = _observation(references, value=Decimal("50.5"), flag=initial_flag)
    repository = TradeObservationRepository(writer_connection)
    repository.save_batch(references.run_id, [original])
    original_row = _fetch_observation(writer_connection, original)
    updated = original.model_copy(update={"flag": updated_flag})

    # Act
    counts = repository.save_batch(references.second_run_id, [updated])

    # Assert
    updated_row = _fetch_observation(writer_connection, updated)
    assert counts == (0, 1)
    assert original_row is not None
    assert updated_row is not None
    assert updated_row["id"] == original_row["id"]
    assert updated_row["run_id"] == references.second_run_id
    assert updated_row["value"] == original.value
    assert updated_row["flag"] == updated_flag


def test_save_batch_should_update_only_the_changed_observation(
    writer_connection: psycopg.Connection,
) -> None:
    # Arrange
    references = _create_reference_data(writer_connection)
    target = _observation(references, period=date(2024, 1, 1), value=Decimal("10"))
    unchanged = _observation(references, period=date(2024, 2, 1), value=Decimal("20"))
    repository = TradeObservationRepository(writer_connection)
    repository.save_batch(references.run_id, [target, unchanged])
    target_before = _fetch_observation(writer_connection, target)
    unchanged_before = _fetch_observation(writer_connection, unchanged)
    updated_target = target.model_copy(update={"value": Decimal("11")})

    # Act
    counts = repository.save_batch(references.second_run_id, [updated_target])

    # Assert
    target_after = _fetch_observation(writer_connection, updated_target)
    unchanged_after = _fetch_observation(writer_connection, unchanged)
    assert counts == (0, 1)
    assert target_before is not None
    assert target_after is not None
    assert unchanged_before is not None
    assert unchanged_after is not None
    assert target_after["id"] == target_before["id"]
    assert target_after["run_id"] == references.second_run_id
    assert target_after["value"] == Decimal("11")
    assert unchanged_after == unchanged_before


# Duplicate business keys within a single batch have no defined repository contract;
# this batch deliberately contains only distinct keys.
def test_save_batch_should_process_new_unchanged_and_modified_rows_with_exact_counts(
    writer_connection: psycopg.Connection,
) -> None:
    # Arrange
    references = _create_reference_data(writer_connection)
    unchanged = _observation(references, period=date(2024, 1, 1), value=Decimal("10"))
    modified = _observation(
        references,
        period=date(2024, 2, 1),
        value=Decimal("20"),
        flag="p",
    )
    new_observation = _observation(
        references,
        period=date(2024, 3, 1),
        value=Decimal("30"),
        flag=None,
    )
    repository = TradeObservationRepository(writer_connection)
    repository.save_batch(references.run_id, [unchanged, modified])
    unchanged_before = _fetch_observation(writer_connection, unchanged)
    modified_before = _fetch_observation(writer_connection, modified)
    changed_observation = modified.model_copy(
        update={"value": Decimal("25.5"), "flag": "e"}
    )

    # Act
    counts = repository.save_batch(
        references.second_run_id,
        [unchanged, changed_observation, new_observation],
    )

    # Assert
    unchanged_after = _fetch_observation(writer_connection, unchanged)
    modified_after = _fetch_observation(writer_connection, changed_observation)
    inserted_after = _fetch_observation(writer_connection, new_observation)
    assert counts == (1, 1)
    assert unchanged_before is not None
    assert unchanged_after == unchanged_before
    assert modified_before is not None
    assert modified_after is not None
    assert modified_after["id"] == modified_before["id"]
    assert modified_after["run_id"] == references.second_run_id
    assert modified_after["value"] == Decimal("25.5")
    assert modified_after["flag"] == "e"
    assert inserted_after is not None
    assert inserted_after["run_id"] == references.second_run_id
    assert len(_fetch_anchor_rows(writer_connection, unchanged)) == 3


@pytest.mark.parametrize(
    "dimension",
    [
        "reporter_id",
        "partner_id",
        "product_id",
        "flow",
        "period",
        "indicator",
        "frequency",
        "dataset_code",
    ],
)
def test_unique_key_should_allow_observations_that_differ_in_each_dimension(
    writer_connection: psycopg.Connection,
    dimension: str,
) -> None:
    # Arrange
    references = _create_reference_data(writer_connection)
    base = _observation(references)
    alternate_values: dict[str, object] = {
        "reporter_id": references.second_reporter_id,
        "partner_id": references.second_partner_id,
        "product_id": references.second_product_id,
        "flow": "2",
        "period": date(2024, 2, 1),
        "indicator": "TRADE_BALANCE",
        "frequency": "A",
        "dataset_code": "DS-045410",
    }
    alternate = base.model_copy(update={dimension: alternate_values[dimension]})
    repository = TradeObservationRepository(writer_connection)

    # Act
    counts = repository.save_batch(references.run_id, [base, alternate])

    # Assert
    assert counts == (2, 0)
    assert _fetch_observation(writer_connection, base) is not None
    assert _fetch_observation(writer_connection, alternate) is not None
    assert _count_observations_for_run(writer_connection, references.run_id) == 2


def test_postgresql_unique_constraint_should_reject_a_duplicate_key(
    writer_connection: psycopg.Connection,
) -> None:
    # Arrange
    references = _create_reference_data(writer_connection)
    observation = _observation(references)
    repository = TradeObservationRepository(writer_connection)
    repository.save_batch(references.run_id, [observation])

    # Act and assert
    with pytest.raises(psycopg.errors.UniqueViolation) as error:
        with writer_connection.transaction():
            _insert_observation_directly(
                writer_connection,
                references.second_run_id,
                observation,
            )

    assert error.value.diag.constraint_name == "uk_trade_observation"
    assert _fetch_observation(writer_connection, observation) is not None


@pytest.mark.parametrize(
    "missing_reference",
    ["reporter_id", "partner_id", "product_id", "run_id"],
)
def test_save_batch_should_enforce_foreign_keys(
    writer_connection: psycopg.Connection,
    missing_reference: str,
) -> None:
    # Arrange
    references = _create_reference_data(writer_connection)
    observation = _observation(references)
    repository = TradeObservationRepository(writer_connection)

    # Act and assert
    with pytest.raises(psycopg.errors.ForeignKeyViolation):
        with writer_connection.transaction():
            if missing_reference == "run_id":
                repository.save_batch(10**18, [observation])
            else:
                invalid_observation = observation.model_copy(
                    update={missing_reference: _unique_code("X")}
                )
                repository.save_batch(references.run_id, [invalid_observation])


@pytest.mark.parametrize(
    "not_null_field",
    [
        "run_id",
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
def test_database_should_enforce_not_null_observation_columns(
    writer_connection: psycopg.Connection,
    not_null_field: str,
) -> None:
    # Arrange
    references = _create_reference_data(writer_connection)
    valid_observation = _observation(references)
    repository = TradeObservationRepository(writer_connection)
    run_id = references.run_id
    invalid_observation = valid_observation
    if not_null_field == "run_id":
        run_id = None
    else:
        invalid_values = valid_observation.model_dump()
        invalid_values[not_null_field] = None
        invalid_observation = TradeObservation.model_construct(**invalid_values)

    # Act and assert
    with pytest.raises(psycopg.errors.NotNullViolation):
        with writer_connection.transaction():
            repository.save_batch(run_id, [invalid_observation])


def test_save_batch_should_not_commit_until_the_caller_commits(
    writer_connection: psycopg.Connection,
    writer_settings,
    migrator_connection: psycopg.Connection,
) -> None:
    # Arrange
    references = _create_reference_data(writer_connection)
    writer_connection.commit()
    observation = _observation(references, value=Decimal("8.75"))
    repository = TradeObservationRepository(writer_connection)

    try:
        # Act
        counts = repository.save_batch(references.run_id, [observation])
        with get_connection(writer_settings) as verification_connection:
            before_commit = _fetch_observation(verification_connection, observation)
        writer_connection.commit()
        with get_connection(writer_settings) as verification_connection:
            after_commit = _fetch_observation(verification_connection, observation)

        # Assert
        assert counts == (1, 0)
        assert before_commit is None
        assert after_commit is not None
        assert after_commit["run_id"] == references.run_id
        assert after_commit["value"] == Decimal("8.75")
    finally:
        writer_connection.rollback()
        with migrator_connection.cursor() as cursor:
            cursor.execute(
                "DELETE FROM tradelens.trade_observation WHERE run_id IN (%s, %s)",
                (references.run_id, references.second_run_id),
            )
            cursor.execute(
                "DELETE FROM tradelens.product WHERE id IN (%s, %s)",
                (references.product_id, references.second_product_id),
            )
            cursor.execute(
                "DELETE FROM tradelens.country WHERE id IN (%s, %s, %s, %s)",
                (
                    references.reporter_id,
                    references.second_reporter_id,
                    references.partner_id,
                    references.second_partner_id,
                ),
            )
            cursor.execute(
                "DELETE FROM tradelens.ingestion_run WHERE id IN (%s, %s)",
                (references.run_id, references.second_run_id),
            )
        migrator_connection.commit()


def test_save_batch_should_rollback_observations_when_the_caller_rolls_back(
    writer_connection: psycopg.Connection,
) -> None:
    # Arrange
    references = _create_reference_data(writer_connection)
    observation = _observation(references)
    repository = TradeObservationRepository(writer_connection)
    repository.save_batch(references.run_id, [observation])

    # Act
    writer_connection.rollback()

    # Assert
    assert _fetch_observation(writer_connection, observation) is None


def test_failed_batch_should_preserve_prior_rows_and_rollback_new_rows(
    writer_connection: psycopg.Connection,
) -> None:
    # Arrange
    references = _create_reference_data(writer_connection)
    existing = _observation(references, period=date(2024, 1, 1), value=Decimal("12"))
    new_observation = _observation(references, period=date(2024, 2, 1), value=Decimal("24"))
    invalid_observation = existing.model_copy(
        update={"reporter_id": _unique_code("X"), "period": date(2024, 3, 1)}
    )
    repository = TradeObservationRepository(writer_connection)
    repository.save_batch(references.run_id, [existing])

    # Act and assert
    with pytest.raises(psycopg.errors.ForeignKeyViolation):
        with writer_connection.transaction():
            repository.save_batch(
                references.second_run_id,
                [new_observation, invalid_observation],
            )

    # Assert
    existing_row = _fetch_observation(writer_connection, existing)
    assert existing_row is not None
    assert existing_row["value"] == Decimal("12")
    assert existing_row["run_id"] == references.run_id
    assert _fetch_observation(writer_connection, new_observation) is None


def test_repository_should_work_with_the_etl_writer_permissions(
    writer_connection: psycopg.Connection,
) -> None:
    # Arrange
    references = _create_reference_data(writer_connection)
    observation = _observation(references)
    repository = TradeObservationRepository(writer_connection)
    with writer_connection.cursor() as cursor:
        cursor.execute(
            """
            SELECT current_user,
                   has_table_privilege(current_user, 'tradelens.trade_observation', 'SELECT'),
                   has_table_privilege(current_user, 'tradelens.trade_observation', 'INSERT'),
                   has_table_privilege(current_user, 'tradelens.trade_observation', 'UPDATE')
            """
        )
        role, can_select, can_insert, can_update = cursor.fetchone()

    # Act
    inserted_counts = repository.save_batch(references.run_id, [observation])
    updated_observation = observation.model_copy(update={"value": Decimal("124")})
    updated_counts = repository.save_batch(references.second_run_id, [updated_observation])

    # Assert
    row = _fetch_observation(writer_connection, updated_observation)
    assert role == "tradelens_writer"
    assert can_select is True
    assert can_insert is True
    assert can_update is True
    assert inserted_counts == (1, 0)
    assert updated_counts == (0, 1)
    assert row is not None
    assert row["run_id"] == references.second_run_id
