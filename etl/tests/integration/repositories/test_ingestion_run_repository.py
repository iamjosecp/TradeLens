from datetime import datetime, timedelta, timezone

import psycopg
import pytest
from psycopg.rows import dict_row

from tradelens_etl.database.connection import get_connection
from tradelens_etl.repositories.ingestion_run_repository import IngestionRunRepository


def _create_run(
    repository: IngestionRunRepository,
    *,
    source: str = "EUROSTAT",
    dataset_code: str = "DS-045409",
    source_url: str = "https://example.test/eurostat/DS-045409",
    query_hash: str = "a" * 64,
    status: str = "RUNNING",
) -> int:
    return repository.create_run(
        source=source,
        dataset_code=dataset_code,
        source_url=source_url,
        query_hash=query_hash,
        status=status,
    )


def _fetch_run(connection: psycopg.Connection, run_id: int) -> dict[str, object] | None:
    with connection.cursor(row_factory=dict_row) as cursor:
        cursor.execute(
            """
            SELECT id, source, dataset_code, structure_version, source_url, query_hash,
                   checksum, source_updated_at, retrieved_at, status,
                   records_inserted, records_updated
            FROM tradelens.ingestion_run
            WHERE id = %s
            """,
            (run_id,),
        )
        return cursor.fetchone()


def test_create_run_should_persist_generated_id_and_initial_fields(
    writer_connection: psycopg.Connection,
) -> None:
    # Arrange
    repository = IngestionRunRepository(writer_connection)

    # Act
    run_id = _create_run(repository)

    # Assert
    run = _fetch_run(writer_connection, run_id)
    assert isinstance(run_id, int)
    assert run == {
        "id": run_id,
        "source": "EUROSTAT",
        "dataset_code": "DS-045409",
        "structure_version": None,
        "source_url": "https://example.test/eurostat/DS-045409",
        "query_hash": "a" * 64,
        "checksum": None,
        "source_updated_at": None,
        "retrieved_at": None,
        "status": "RUNNING",
        "records_inserted": 0,
        "records_updated": 0,
    }


def test_create_run_should_allow_multiple_runs_for_the_same_query(
    writer_connection: psycopg.Connection,
) -> None:
    # Arrange
    repository = IngestionRunRepository(writer_connection)

    # Act
    first_run_id = _create_run(repository)
    second_run_id = _create_run(repository)

    # Assert
    first_run = _fetch_run(writer_connection, first_run_id)
    second_run = _fetch_run(writer_connection, second_run_id)
    assert first_run_id != second_run_id
    assert first_run is not None
    assert second_run is not None
    assert first_run["query_hash"] == second_run["query_hash"] == "a" * 64
    assert first_run["status"] == second_run["status"] == "RUNNING"


def test_update_metadata_should_persist_timezone_aware_timestamps_and_preserve_run_fields(
    writer_connection: psycopg.Connection,
) -> None:
    # Arrange
    repository = IngestionRunRepository(writer_connection)
    run_id = _create_run(repository)
    source_updated_at = datetime(
        2025, 2, 3, 10, 5, tzinfo=timezone(timedelta(hours=2))
    )
    retrieved_at = datetime(2025, 2, 4, 7, 8, tzinfo=timezone.utc)

    # Act
    repository.update_metadata(
        run_id=run_id,
        structure_version="2.0",
        checksum="b" * 64,
        source_updated_at=source_updated_at,
        retrieved_at=retrieved_at,
    )

    # Assert
    run = _fetch_run(writer_connection, run_id)
    assert run is not None
    assert run["structure_version"] == "2.0"
    assert run["checksum"] == "b" * 64
    assert run["source_updated_at"] == source_updated_at
    assert run["retrieved_at"] == retrieved_at
    assert run["source_updated_at"].utcoffset() == timedelta(0)
    assert run["retrieved_at"].utcoffset() == timedelta(0)
    assert run["source"] == "EUROSTAT"
    assert run["dataset_code"] == "DS-045409"
    assert run["source_url"] == "https://example.test/eurostat/DS-045409"
    assert run["query_hash"] == "a" * 64
    assert run["status"] == "RUNNING"
    assert run["records_inserted"] == 0
    assert run["records_updated"] == 0


def test_update_metadata_should_accept_nullable_metadata_fields(
    writer_connection: psycopg.Connection,
) -> None:
    # Arrange
    repository = IngestionRunRepository(writer_connection)
    run_id = _create_run(repository)
    retrieved_at = datetime(2025, 2, 4, 7, 8, tzinfo=timezone.utc)

    # Act
    repository.update_metadata(
        run_id=run_id,
        structure_version=None,
        checksum=None,
        source_updated_at=None,
        retrieved_at=retrieved_at,
    )

    # Assert
    run = _fetch_run(writer_connection, run_id)
    assert run is not None
    assert run["structure_version"] is None
    assert run["checksum"] is None
    assert run["source_updated_at"] is None
    assert run["retrieved_at"] == retrieved_at


def test_update_metadata_should_only_change_the_requested_run(
    writer_connection: psycopg.Connection,
) -> None:
    # Arrange
    repository = IngestionRunRepository(writer_connection)
    target_run_id = _create_run(repository, query_hash="c" * 64)
    other_run_id = _create_run(repository, query_hash="d" * 64)
    updated_at = datetime(2025, 5, 1, tzinfo=timezone.utc)
    retrieved_at = datetime(2025, 5, 2, tzinfo=timezone.utc)

    # Act
    repository.update_metadata(
        run_id=target_run_id,
        structure_version="2.1",
        checksum="e" * 64,
        source_updated_at=updated_at,
        retrieved_at=retrieved_at,
    )

    # Assert
    target_run = _fetch_run(writer_connection, target_run_id)
    other_run = _fetch_run(writer_connection, other_run_id)
    assert target_run is not None
    assert target_run["structure_version"] == "2.1"
    assert target_run["checksum"] == "e" * 64
    assert other_run == {
        "id": other_run_id,
        "source": "EUROSTAT",
        "dataset_code": "DS-045409",
        "structure_version": None,
        "source_url": "https://example.test/eurostat/DS-045409",
        "query_hash": "d" * 64,
        "checksum": None,
        "source_updated_at": None,
        "retrieved_at": None,
        "status": "RUNNING",
        "records_inserted": 0,
        "records_updated": 0,
    }


@pytest.mark.parametrize(
    ("structure_version", "checksum"),
    [("V" * 21, None), (None, "C" * 65)],
)
def test_update_metadata_should_enforce_database_varchar_limits(
    writer_connection: psycopg.Connection,
    structure_version: str | None,
    checksum: str | None,
) -> None:
    # Arrange
    repository = IngestionRunRepository(writer_connection)
    run_id = _create_run(repository)
    retrieved_at = datetime(2025, 5, 3, tzinfo=timezone.utc)

    # Act and assert
    with pytest.raises(psycopg.errors.StringDataRightTruncation):
        with writer_connection.transaction():
            repository.update_metadata(
                run_id=run_id,
                structure_version=structure_version,
                checksum=checksum,
                source_updated_at=None,
                retrieved_at=retrieved_at,
            )

    # Assert
    run = _fetch_run(writer_connection, run_id)
    assert run is not None
    assert run["structure_version"] is None
    assert run["checksum"] is None
    assert run["status"] == "RUNNING"


@pytest.mark.parametrize(
    ("status", "records_inserted", "records_updated"),
    [("COMPLETED", 12, 4), ("FAILED", 3, 1)],
)
def test_finish_run_should_update_only_the_requested_run_and_preserve_metadata(
    writer_connection: psycopg.Connection,
    status: str,
    records_inserted: int,
    records_updated: int,
) -> None:
    # Arrange
    repository = IngestionRunRepository(writer_connection)
    target_run_id = _create_run(repository, query_hash="f" * 64)
    other_run_id = _create_run(repository, query_hash="0" * 64)
    source_updated_at = datetime(2025, 6, 1, tzinfo=timezone.utc)
    retrieved_at = datetime(2025, 6, 2, tzinfo=timezone.utc)
    repository.update_metadata(
        run_id=target_run_id,
        structure_version="2.2",
        checksum="1" * 64,
        source_updated_at=source_updated_at,
        retrieved_at=retrieved_at,
    )

    # Act
    repository.finish_run(
        run_id=target_run_id,
        status=status,
        records_inserted=records_inserted,
        records_updated=records_updated,
    )

    # Assert
    target_run = _fetch_run(writer_connection, target_run_id)
    other_run = _fetch_run(writer_connection, other_run_id)
    assert target_run is not None
    assert target_run["status"] == status
    assert target_run["records_inserted"] == records_inserted
    assert target_run["records_updated"] == records_updated
    assert target_run["structure_version"] == "2.2"
    assert target_run["checksum"] == "1" * 64
    assert target_run["source_updated_at"] == source_updated_at
    assert target_run["retrieved_at"] == retrieved_at
    assert target_run["source"] == "EUROSTAT"
    assert target_run["dataset_code"] == "DS-045409"
    assert target_run["source_url"] == "https://example.test/eurostat/DS-045409"
    assert target_run["query_hash"] == "f" * 64
    assert other_run is not None
    assert other_run["status"] == "RUNNING"
    assert other_run["records_inserted"] == 0
    assert other_run["records_updated"] == 0


def test_finish_run_should_allow_zero_record_counts(
    writer_connection: psycopg.Connection,
) -> None:
    # Arrange
    repository = IngestionRunRepository(writer_connection)
    run_id = _create_run(repository)

    # Act
    repository.finish_run(
        run_id=run_id,
        status="COMPLETED",
        records_inserted=0,
        records_updated=0,
    )

    # Assert
    run = _fetch_run(writer_connection, run_id)
    assert run is not None
    assert run["status"] == "COMPLETED"
    assert run["records_inserted"] == 0
    assert run["records_updated"] == 0


@pytest.mark.parametrize(
    ("records_inserted", "records_updated"),
    [(None, 1), (1, None)],
)
def test_finish_run_should_enforce_non_null_record_counters(
    writer_connection: psycopg.Connection,
    records_inserted: int | None,
    records_updated: int | None,
) -> None:
    # Arrange
    repository = IngestionRunRepository(writer_connection)
    run_id = _create_run(repository)

    # Act and assert
    with pytest.raises(psycopg.errors.NotNullViolation):
        with writer_connection.transaction():
            repository.finish_run(
                run_id=run_id,
                status="COMPLETED",
                records_inserted=records_inserted,
                records_updated=records_updated,
            )

    # Assert
    run = _fetch_run(writer_connection, run_id)
    assert run is not None
    assert run["status"] == "RUNNING"
    assert run["records_inserted"] == 0
    assert run["records_updated"] == 0


def test_create_run_should_persist_after_commit(
    writer_connection: psycopg.Connection,
    writer_settings,
) -> None:
    # Arrange
    repository = IngestionRunRepository(writer_connection)
    run_id = _create_run(repository, query_hash="2" * 64)

    # Act
    writer_connection.commit()
    with get_connection(writer_settings) as verification_connection:
        persisted_run = _fetch_run(verification_connection, run_id)

    # Assert
    assert persisted_run is not None
    assert persisted_run["id"] == run_id
    assert persisted_run["status"] == "RUNNING"
    assert persisted_run["query_hash"] == "2" * 64


def test_create_run_should_disappear_after_rollback(
    writer_connection: psycopg.Connection,
) -> None:
    # Arrange
    repository = IngestionRunRepository(writer_connection)
    run_id = _create_run(repository, query_hash="3" * 64)

    # Act
    writer_connection.rollback()

    # Assert
    assert _fetch_run(writer_connection, run_id) is None


@pytest.mark.parametrize(
    ("field", "value"),
    [
        ("source", "S" * 21),
        ("dataset_code", "D" * 21),
        ("query_hash", "H" * 65),
        ("status", "T" * 21),
    ],
)
def test_create_run_should_enforce_database_varchar_limits(
    writer_connection: psycopg.Connection,
    field: str,
    value: str,
) -> None:
    # Arrange
    repository = IngestionRunRepository(writer_connection)
    run_values: dict[str, str | None] = {
        "source": "EUROSTAT",
        "dataset_code": "DS-045409",
        "source_url": "https://example.test/eurostat/DS-045409",
        "query_hash": "a" * 64,
        "status": "RUNNING",
    }
    run_values[field] = value

    # Act and assert
    with pytest.raises(psycopg.errors.StringDataRightTruncation):
        with writer_connection.transaction():
            repository.create_run(**run_values)


@pytest.mark.parametrize("field", ["source", "dataset_code", "source_url", "query_hash", "status"])
def test_create_run_should_enforce_database_not_null_constraints(
    writer_connection: psycopg.Connection,
    field: str,
) -> None:
    # Arrange
    repository = IngestionRunRepository(writer_connection)
    run_values: dict[str, str | None] = {
        "source": "EUROSTAT",
        "dataset_code": "DS-045409",
        "source_url": "https://example.test/eurostat/DS-045409",
        "query_hash": "a" * 64,
        "status": "RUNNING",
    }
    run_values[field] = None

    # Act and assert
    with pytest.raises(psycopg.errors.NotNullViolation):
        with writer_connection.transaction():
            repository.create_run(**run_values)


def test_repository_should_work_with_the_etl_writer_permissions(
    writer_connection: psycopg.Connection,
) -> None:
    # Arrange
    repository = IngestionRunRepository(writer_connection)
    with writer_connection.cursor() as cursor:
        cursor.execute(
            """
            SELECT current_user,
                   has_table_privilege(current_user, 'tradelens.ingestion_run', 'SELECT'),
                   has_table_privilege(current_user, 'tradelens.ingestion_run', 'INSERT'),
                   has_table_privilege(current_user, 'tradelens.ingestion_run', 'UPDATE')
            """
        )
        role, can_select, can_insert, can_update = cursor.fetchone()

    # Act
    run_id = _create_run(repository)
    repository.finish_run(run_id, "COMPLETED", 1, 0)

    # Assert
    run = _fetch_run(writer_connection, run_id)
    assert role == "tradelens_writer"
    assert can_select is True
    assert can_insert is True
    assert can_update is True
    assert run is not None
    assert run["status"] == "COMPLETED"
