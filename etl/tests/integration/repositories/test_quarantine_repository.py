from uuid import uuid4

import psycopg
import pytest
from psycopg.rows import dict_row

from tradelens_etl.database.connection import get_connection
from tradelens_etl.models.quarantine import Quarantine
from tradelens_etl.repositories.ingestion_run_repository import IngestionRunRepository
from tradelens_etl.repositories.quarantine_repository import QuarantineRepository


def _create_run(connection: psycopg.Connection) -> int:
    return IngestionRunRepository(connection).create_run(
        source="EUROSTAT",
        dataset_code="DS-045409",
        source_url=f"https://example.test/eurostat/{uuid4().hex}",
        query_hash=uuid4().hex,
        status="RUNNING",
    )


def _fetch_quarantines(
    connection: psycopg.Connection,
    run_id: int,
) -> list[dict[str, object]]:
    with connection.cursor(row_factory=dict_row) as cursor:
        cursor.execute(
            """
            SELECT id, run_id, reason, raw_ref
            FROM tradelens.quarantine
            WHERE run_id = %s
            ORDER BY id
            """,
            (run_id,),
        )
        return cursor.fetchall()


def _quarantine_count(connection: psycopg.Connection) -> int:
    with connection.cursor() as cursor:
        cursor.execute("SELECT COUNT(*) FROM tradelens.quarantine")
        return cursor.fetchone()[0]


def test_save_batch_should_insert_quarantine_with_generated_id_and_all_fields(
    writer_connection: psycopg.Connection,
) -> None:
    # Arrange
    run_id = _create_run(writer_connection)
    rejected = Quarantine(reason="Invalid trade value", raw_ref="value[12]")
    repository = QuarantineRepository(writer_connection)

    # Act
    repository.save_batch(run_id, [rejected])

    # Assert
    rows = _fetch_quarantines(writer_connection, run_id)
    assert len(rows) == 1
    assert rows[0]["id"] > 0
    assert rows[0]["run_id"] == run_id
    assert rows[0]["reason"] == rejected.reason
    assert rows[0]["raw_ref"] == rejected.raw_ref


def test_save_batch_should_insert_multiple_records_for_the_same_run(
    writer_connection: psycopg.Connection,
) -> None:
    # Arrange
    run_id = _create_run(writer_connection)
    rejected = [
        Quarantine(reason="Invalid reporter", raw_ref="reporter[0]"),
        Quarantine(reason="Invalid value", raw_ref="value[4]"),
    ]
    repository = QuarantineRepository(writer_connection)

    # Act
    repository.save_batch(run_id, rejected)

    # Assert
    rows = _fetch_quarantines(writer_connection, run_id)
    assert [(row["reason"], row["raw_ref"]) for row in rows] == [
        (record.reason, record.raw_ref) for record in rejected
    ]
    assert all(row["run_id"] == run_id for row in rows)


def test_save_batch_should_leave_quarantine_table_unchanged_for_empty_input(
    writer_connection: psycopg.Connection,
) -> None:
    # Arrange
    run_id = _create_run(writer_connection)
    repository = QuarantineRepository(writer_connection)
    count_before = _quarantine_count(writer_connection)

    # Act
    repository.save_batch(run_id, [])

    # Assert
    assert _quarantine_count(writer_connection) == count_before


def test_save_batch_should_associate_records_with_their_own_ingestion_runs(
    writer_connection: psycopg.Connection,
) -> None:
    # Arrange
    first_run_id = _create_run(writer_connection)
    second_run_id = _create_run(writer_connection)
    repository = QuarantineRepository(writer_connection)

    # Act
    repository.save_batch(
        first_run_id,
        [Quarantine(reason="First run rejection", raw_ref="value[1]")],
    )
    repository.save_batch(
        second_run_id,
        [Quarantine(reason="Second run rejection", raw_ref="value[2]")],
    )

    # Assert
    first_rows = _fetch_quarantines(writer_connection, first_run_id)
    second_rows = _fetch_quarantines(writer_connection, second_run_id)
    assert [(row["reason"], row["raw_ref"]) for row in first_rows] == [
        ("First run rejection", "value[1]")
    ]
    assert [(row["reason"], row["raw_ref"]) for row in second_rows] == [
        ("Second run rejection", "value[2]")
    ]


def test_save_batch_should_preserve_unicode_in_reason_and_raw_reference(
    writer_connection: psycopg.Connection,
) -> None:
    # Arrange
    run_id = _create_run(writer_connection)
    rejected = Quarantine(
        reason="Valor inválido en España: café, región ñandú ☕",
        raw_ref="dimension[región=España]/value[0]",
    )
    repository = QuarantineRepository(writer_connection)

    # Act
    repository.save_batch(run_id, [rejected])

    # Assert
    rows = _fetch_quarantines(writer_connection, run_id)
    assert [(row["reason"], row["raw_ref"]) for row in rows] == [
        (rejected.reason, rejected.raw_ref)
    ]


def test_save_batch_should_reject_a_run_id_without_a_parent_ingestion(
    writer_connection: psycopg.Connection,
) -> None:
    # Arrange
    repository = QuarantineRepository(writer_connection)
    rejected = Quarantine(reason="Invalid trade value", raw_ref="value[12]")

    # Act and assert
    with pytest.raises(psycopg.errors.ForeignKeyViolation):
        with writer_connection.transaction():
            repository.save_batch(10**18, [rejected])


def test_save_batch_should_enforce_run_id_not_null(
    writer_connection: psycopg.Connection,
) -> None:
    # Arrange
    run_id = _create_run(writer_connection)
    repository = QuarantineRepository(writer_connection)
    rejected = Quarantine(reason="Invalid trade value", raw_ref="value[12]")

    # Act and assert
    with pytest.raises(psycopg.errors.NotNullViolation):
        with writer_connection.transaction():
            repository.save_batch(None, [rejected])

    # Assert
    assert _fetch_quarantines(writer_connection, run_id) == []


def test_save_batch_should_enforce_reason_not_null_and_roll_back_a_failed_batch(
    writer_connection: psycopg.Connection,
) -> None:
    # Arrange
    run_id = _create_run(writer_connection)
    valid_record = Quarantine(reason="Valid rejection", raw_ref="value[1]")
    invalid_record = Quarantine.model_construct(reason=None, raw_ref="value[2]")
    repository = QuarantineRepository(writer_connection)

    # Act
    with pytest.raises(psycopg.errors.NotNullViolation):
        with writer_connection.transaction():
            repository.save_batch(run_id, [valid_record, invalid_record])

    # Assert
    assert _fetch_quarantines(writer_connection, run_id) == []


def test_save_batch_should_persist_after_commit(
    writer_connection: psycopg.Connection,
    writer_settings,
) -> None:
    # Arrange
    run_id = _create_run(writer_connection)
    rejected = Quarantine(reason="Committed rejection", raw_ref="value[3]")
    repository = QuarantineRepository(writer_connection)
    repository.save_batch(run_id, [rejected])

    # Act
    writer_connection.commit()
    with get_connection(writer_settings) as verification_connection:
        persisted_rows = _fetch_quarantines(verification_connection, run_id)

    # Assert
    assert len(persisted_rows) == 1
    assert persisted_rows[0]["run_id"] == run_id
    assert persisted_rows[0]["reason"] == rejected.reason
    assert persisted_rows[0]["raw_ref"] == rejected.raw_ref


def test_save_batch_should_rollback_records_with_their_uncommitted_run(
    writer_connection: psycopg.Connection,
) -> None:
    # Arrange
    run_id = _create_run(writer_connection)
    repository = QuarantineRepository(writer_connection)
    repository.save_batch(
        run_id,
        [Quarantine(reason="Rolled back rejection", raw_ref="value[5]")],
    )

    # Act
    writer_connection.rollback()

    # Assert
    assert _fetch_quarantines(writer_connection, run_id) == []
    with writer_connection.cursor() as cursor:
        cursor.execute("SELECT id FROM tradelens.ingestion_run WHERE id = %s", (run_id,))
        assert cursor.fetchone() is None


def test_repository_should_work_with_the_etl_writer_permissions(
    writer_connection: psycopg.Connection,
) -> None:
    # Arrange
    run_id = _create_run(writer_connection)
    rejected = Quarantine(reason="Writer permission check", raw_ref="value[6]")
    repository = QuarantineRepository(writer_connection)
    with writer_connection.cursor() as cursor:
        cursor.execute(
            """
            SELECT current_user,
                   has_table_privilege(current_user, 'tradelens.quarantine', 'SELECT'),
                   has_table_privilege(current_user, 'tradelens.quarantine', 'INSERT')
            """
        )
        role, can_select, can_insert = cursor.fetchone()

    # Act
    repository.save_batch(run_id, [rejected])

    # Assert
    assert role == "tradelens_writer"
    assert can_select is True
    assert can_insert is True
    assert _fetch_quarantines(writer_connection, run_id)[0]["reason"] == rejected.reason
