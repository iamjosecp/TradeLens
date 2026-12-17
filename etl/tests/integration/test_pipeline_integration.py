import hashlib
import json
from collections.abc import Generator
from dataclasses import dataclass
from datetime import datetime
from decimal import Decimal
from pathlib import Path
from uuid import uuid4

import httpx
import psycopg
import pytest
from psycopg.rows import dict_row

from tradelens_etl.config import Settings
from tradelens_etl.database.connection import get_connection
from tradelens_etl.extractors.eurostat_extractor import EurostatExtractor
from tradelens_etl.pipeline import Pipeline

FIXTURE_PATH = (
    Path(__file__).resolve().parents[1]
    / "fixtures"
    / "eurostat"
    / "monthly_sparse_object.json"
)
SOURCE_UPDATED_AT = "2025-02-03T04:05:06+00:00"
VALUE_TOKENS = {
    "0": "123456789012345678.123456789012345678",
    "2": "0",
    "4": "42.125",
    "7": "99.0",
}


@dataclass(frozen=True)
class PipelineScenario:
    settings: Settings
    filters: dict[str, str]
    reporter_id: str
    partner_ids: tuple[str, str]
    product_id: str
    fixture_json: str
    source_url: str
    query_hash: str

    @property
    def country_ids(self) -> tuple[str, str, str]:
        return (self.reporter_id, *self.partner_ids)


def _mock_eurostat_http(
    monkeypatch: pytest.MonkeyPatch,
    responses: list[tuple[int, bytes] | Exception],
) -> list[tuple[str, float]]:
    pending_responses = iter(responses)
    calls: list[tuple[str, float]] = []

    def fake_get(url: str, timeout: float) -> httpx.Response:
        calls.append((url, timeout))
        response = next(pending_responses)
        if isinstance(response, Exception):
            raise response

        status_code, content = response
        return httpx.Response(
            status_code,
            content=content,
            request=httpx.Request("GET", url),
        )

    monkeypatch.setattr(
        "tradelens_etl.extractors.eurostat_extractor.httpx.get",
        fake_get,
    )
    return calls


def _make_response_body(
    scenario: PipelineScenario,
    *,
    invalid_positions: tuple[str, ...] = (),
    value_overrides: dict[str, str] | None = None,
    empty_values: bool = False,
) -> bytes:
    body = scenario.fixture_json
    code_replacements = {
        "ES": scenario.reporter_id,
        "FR": scenario.partner_ids[0],
        "US": scenario.partner_ids[1],
        "090111": scenario.product_id,
    }
    for existing_code, test_code in code_replacements.items():
        existing_token = json.dumps(existing_code)
        assert existing_token in body
        body = body.replace(existing_token, json.dumps(test_code))

    body = body.replace(
        '  "version": "2.0",',
        (
            '  "version": "2.0",\n'
            f'  "updated": "{SOURCE_UPDATED_AT}",\n'
            '  "extension": {"datastructure": {"version": "2.1"}},'
        ),
        1,
    )

    if empty_values:
        value_start = body.index('  "value": {')
        status_start = body.index('  "status":', value_start)
        body = body[:value_start] + '  "value": {},\n' + body[status_start:]
        return body.encode("utf-8")

    overrides = value_overrides or {}
    for position, original_token in VALUE_TOKENS.items():
        replacement = overrides.get(position, original_token)
        if position in invalid_positions:
            replacement = json.dumps("not-a-number")

        original_entry = f'"{position}": {original_token}'
        replacement_entry = f'"{position}": {replacement}'
        assert original_entry in body
        body = body.replace(original_entry, replacement_entry, 1)

    return body.encode("utf-8")


def _fetch_runs(
    connection: psycopg.Connection,
    scenario: PipelineScenario,
) -> list[dict[str, object]]:
    with connection.cursor(row_factory=dict_row) as cursor:
        cursor.execute(
            """
            SELECT id, source, dataset_code, structure_version, source_url,
                   query_hash, checksum, source_updated_at, retrieved_at,
                   status, records_inserted, records_updated
            FROM tradelens.ingestion_run
            WHERE query_hash = %s
            ORDER BY id
            """,
            (scenario.query_hash,),
        )
        return cursor.fetchall()


def _fetch_countries(
    connection: psycopg.Connection,
    scenario: PipelineScenario,
) -> list[dict[str, object]]:
    with connection.cursor(row_factory=dict_row) as cursor:
        cursor.execute(
            """
            SELECT id, name, description
            FROM tradelens.country
            WHERE id = ANY(%s::varchar[])
            ORDER BY id
            """,
            (list(scenario.country_ids),),
        )
        return cursor.fetchall()


def _fetch_products(
    connection: psycopg.Connection,
    scenario: PipelineScenario,
) -> list[dict[str, object]]:
    with connection.cursor(row_factory=dict_row) as cursor:
        cursor.execute(
            """
            SELECT id, name, description
            FROM tradelens.product
            WHERE id = %s
            """,
            (scenario.product_id,),
        )
        return cursor.fetchall()


def _fetch_observations(
    connection: psycopg.Connection,
    scenario: PipelineScenario,
) -> list[dict[str, object]]:
    with connection.cursor(row_factory=dict_row) as cursor:
        cursor.execute(
            """
            SELECT id, run_id, reporter_id, partner_id, product_id, dataset_code,
                   frequency, flow, indicator, period, value, flag
            FROM tradelens.trade_observation
            WHERE reporter_id = %s
              AND partner_id = ANY(%s::varchar[])
              AND product_id = %s
              AND dataset_code = %s
            ORDER BY period, partner_id, flow
            """,
            (
                scenario.reporter_id,
                list(scenario.partner_ids),
                scenario.product_id,
                scenario.settings.eurostat_dataset,
            ),
        )
        return cursor.fetchall()


def _fetch_quarantines(
    connection: psycopg.Connection,
    scenario: PipelineScenario,
) -> list[dict[str, object]]:
    with connection.cursor(row_factory=dict_row) as cursor:
        cursor.execute(
            """
            SELECT id, run_id, reason, raw_ref
            FROM tradelens.quarantine
            WHERE run_id IN (
                SELECT id
                FROM tradelens.ingestion_run
                WHERE query_hash = %s
            )
            ORDER BY id
            """,
            (scenario.query_hash,),
        )
        return cursor.fetchall()


def _snapshot(scenario: PipelineScenario) -> dict[str, list[dict[str, object]]]:
    with get_connection(scenario.settings) as connection:
        return {
            "runs": _fetch_runs(connection, scenario),
            "countries": _fetch_countries(connection, scenario),
            "products": _fetch_products(connection, scenario),
            "observations": _fetch_observations(connection, scenario),
            "quarantines": _fetch_quarantines(connection, scenario),
        }


def _cleanup_scenario(
    connection: psycopg.Connection,
    scenario: PipelineScenario,
) -> None:
    with connection.cursor() as cursor:
        cursor.execute(
            """
            DELETE FROM tradelens.trade_observation
            WHERE run_id IN (
                SELECT id FROM tradelens.ingestion_run WHERE query_hash = %s
            )
            """,
            (scenario.query_hash,),
        )
        cursor.execute(
            """
            DELETE FROM tradelens.quarantine
            WHERE run_id IN (
                SELECT id FROM tradelens.ingestion_run WHERE query_hash = %s
            )
            """,
            (scenario.query_hash,),
        )
        cursor.execute(
            "DELETE FROM tradelens.country WHERE id = ANY(%s::varchar[])",
            (list(scenario.country_ids),),
        )
        cursor.execute(
            "DELETE FROM tradelens.product WHERE id = %s",
            (scenario.product_id,),
        )
        cursor.execute(
            "DELETE FROM tradelens.ingestion_run WHERE query_hash = %s",
            (scenario.query_hash,),
        )
    connection.commit()


@pytest.fixture
def pipeline_scenario(
    writer_settings: Settings,
    migrator_connection: psycopg.Connection,
) -> Generator[PipelineScenario]:
    settings = writer_settings.model_copy(
        update={
            "eurostat_base_url": "https://api.eurostat.test",
            "http_timeout": 3.0,
        }
    )
    reporter_id = f"ES{uuid4().hex[:6].upper()}"
    partner_ids = (
        f"FR{uuid4().hex[:6].upper()}",
        f"US{uuid4().hex[:6].upper()}",
    )
    product_id = f"0901{uuid4().hex[:8]}"
    filters = {"freq": "M", "reporter": reporter_id}
    source_url = EurostatExtractor(settings).build_url(filters)
    scenario = PipelineScenario(
        settings=settings,
        filters=filters,
        reporter_id=reporter_id,
        partner_ids=partner_ids,
        product_id=product_id,
        fixture_json=FIXTURE_PATH.read_text(encoding="utf-8"),
        source_url=source_url,
        query_hash=hashlib.sha256(source_url.encode("utf-8")).hexdigest(),
    )

    try:
        yield scenario
    finally:
        _cleanup_scenario(migrator_connection, scenario)


def test_pipeline_should_import_and_persist_a_complete_response(
    pipeline_scenario: PipelineScenario,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    # Arrange
    response_body = _make_response_body(pipeline_scenario)
    calls = _mock_eurostat_http(monkeypatch, [(200, response_body)])
    pipeline = Pipeline(pipeline_scenario.settings)

    # Act
    result = pipeline.run(pipeline_scenario.filters)

    # Assert
    assert result[1:] == (4, 0)
    assert calls == [(pipeline_scenario.source_url, 3.0)]
    snapshot = _snapshot(pipeline_scenario)
    assert len(snapshot["runs"]) == 1
    run = snapshot["runs"][0]
    assert result[0] == run["id"]
    assert run["source"] == "ESTAT"
    assert run["dataset_code"] == pipeline_scenario.settings.eurostat_dataset
    assert run["source_url"] == pipeline_scenario.source_url
    assert run["query_hash"] == pipeline_scenario.query_hash
    assert run["structure_version"] == "2.1"
    assert run["checksum"] == hashlib.sha256(response_body).hexdigest()
    assert run["source_updated_at"] == datetime.fromisoformat(SOURCE_UPDATED_AT)
    assert run["retrieved_at"].tzinfo is not None
    assert run["status"] == "COMPLETED"
    assert run["records_inserted"] == 4
    assert run["records_updated"] == 0

    countries = {row["id"]: row for row in snapshot["countries"]}
    assert set(countries) == set(pipeline_scenario.country_ids)
    assert countries[pipeline_scenario.reporter_id]["name"] == "Spain"
    assert countries[pipeline_scenario.partner_ids[0]]["name"] == "France"
    assert countries[pipeline_scenario.partner_ids[1]]["name"] == "United States"
    assert all(row["description"] == row["name"] for row in countries.values())
    assert snapshot["products"] == [
        {
            "id": pipeline_scenario.product_id,
            "name": "Coffee",
            "description": "Coffee",
        }
    ]

    observations = snapshot["observations"]
    assert len(observations) == 4
    assert len({row["id"] for row in observations}) == 4
    assert all(row["run_id"] == result[0] for row in observations)
    assert all(
        row["reporter_id"] == pipeline_scenario.reporter_id for row in observations
    )
    assert all(
        row["product_id"] == pipeline_scenario.product_id for row in observations
    )
    assert all(
        row["dataset_code"] == pipeline_scenario.settings.eurostat_dataset
        for row in observations
    )

    by_key = {
        (row["partner_id"], row["flow"], row["period"]): row
        for row in observations
    }
    first_observation = by_key[
        (pipeline_scenario.partner_ids[0], "1", datetime(2024, 1, 1).date())
    ]
    assert first_observation["frequency"] == "M"
    assert first_observation["indicator"] == "VALUE_IN_EUROS"
    assert first_observation["value"].as_tuple() == Decimal(
        "123456789012345678.123456789012345678"
    ).as_tuple()
    assert first_observation["flag"] == "p"
    zero_observation = by_key[
        (pipeline_scenario.partner_ids[0], "2", datetime(2024, 1, 1).date())
    ]
    assert zero_observation["value"] == Decimal("0")
    assert zero_observation["flag"] is None
    estimated_observation = by_key[
        (pipeline_scenario.partner_ids[1], "1", datetime(2024, 1, 1).date())
    ]
    assert estimated_observation["value"] == Decimal("42.125")
    assert estimated_observation["flag"] == "e"
    flagged_observation = by_key[
        (pipeline_scenario.partner_ids[1], "2", datetime(2024, 2, 1).date())
    ]
    assert flagged_observation["value"] == Decimal("99.0")
    assert flagged_observation["flag"] == "q"
    assert (
        pipeline_scenario.partner_ids[0],
        "1",
        datetime(2024, 2, 1).date(),
    ) not in by_key
    assert snapshot["quarantines"] == []


def test_pipeline_should_be_idempotent_for_the_same_import(
    pipeline_scenario: PipelineScenario,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    # Arrange
    response_body = _make_response_body(pipeline_scenario)
    _mock_eurostat_http(monkeypatch, [(200, response_body), (200, response_body)])
    pipeline = Pipeline(pipeline_scenario.settings)

    # Act
    first_result = pipeline.run(pipeline_scenario.filters)
    second_result = pipeline.run(pipeline_scenario.filters)

    # Assert
    assert first_result[1:] == (4, 0)
    assert second_result[1:] == (0, 0)
    snapshot = _snapshot(pipeline_scenario)
    assert len(snapshot["runs"]) == 2
    first_run, second_run = snapshot["runs"]
    assert first_run["id"] == first_result[0]
    assert second_run["id"] == second_result[0]
    assert first_run["id"] != second_run["id"]
    assert first_run["query_hash"] == second_run["query_hash"] == pipeline_scenario.query_hash
    checksum = hashlib.sha256(response_body).hexdigest()
    assert first_run["checksum"] == second_run["checksum"] == checksum
    assert first_run["status"] == second_run["status"] == "COMPLETED"
    assert (first_run["records_inserted"], first_run["records_updated"]) == (4, 0)
    assert (second_run["records_inserted"], second_run["records_updated"]) == (0, 0)
    assert len(snapshot["countries"]) == 3
    assert len(snapshot["products"]) == 1
    assert len(snapshot["observations"]) == 4
    assert len({row["id"] for row in snapshot["observations"]}) == 4
    assert all(row["run_id"] == first_result[0] for row in snapshot["observations"])
    assert snapshot["quarantines"] == []


def test_pipeline_should_update_changed_values_without_inserting_duplicates(
    pipeline_scenario: PipelineScenario,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    # Arrange
    first_body = _make_response_body(pipeline_scenario)
    second_body = _make_response_body(
        pipeline_scenario,
        value_overrides={"0": "777.125"},
    )
    _mock_eurostat_http(monkeypatch, [(200, first_body), (200, second_body)])
    pipeline = Pipeline(pipeline_scenario.settings)

    # Act
    first_result = pipeline.run(pipeline_scenario.filters)
    first_rows = _snapshot(pipeline_scenario)["observations"]
    second_result = pipeline.run(pipeline_scenario.filters)

    # Assert
    assert first_result[1:] == (4, 0)
    assert second_result[1:] == (0, 1)
    snapshot = _snapshot(pipeline_scenario)
    assert len(snapshot["runs"]) == 2
    first_run, second_run = snapshot["runs"]
    assert first_run["query_hash"] == second_run["query_hash"] == pipeline_scenario.query_hash
    assert first_run["checksum"] == hashlib.sha256(first_body).hexdigest()
    assert second_run["checksum"] == hashlib.sha256(second_body).hexdigest()
    assert first_run["checksum"] != second_run["checksum"]
    assert (second_run["records_inserted"], second_run["records_updated"]) == (0, 1)
    assert len(snapshot["observations"]) == 4

    key = (
        pipeline_scenario.partner_ids[0],
        "1",
        datetime(2024, 1, 1).date(),
    )
    first_target = next(
        row
        for row in first_rows
        if (row["partner_id"], row["flow"], row["period"]) == key
    )
    updated_target = next(
        row
        for row in snapshot["observations"]
        if (row["partner_id"], row["flow"], row["period"]) == key
    )
    assert updated_target["id"] == first_target["id"]
    assert updated_target["value"] == Decimal("777.125")
    assert updated_target["flag"] == "p"
    assert updated_target["run_id"] == second_result[0]
    assert all(
        row["run_id"] == first_result[0]
        for row in snapshot["observations"]
        if row["id"] != updated_target["id"]
    )
    assert snapshot["quarantines"] == []


def test_pipeline_should_persist_valid_observations_and_quarantine_invalid_values(
    pipeline_scenario: PipelineScenario,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    # Arrange
    response_body = _make_response_body(
        pipeline_scenario,
        invalid_positions=("4",),
    )
    _mock_eurostat_http(monkeypatch, [(200, response_body)])

    # Act
    run_id, inserted, updated = Pipeline(pipeline_scenario.settings).run(
        pipeline_scenario.filters
    )

    # Assert
    snapshot = _snapshot(pipeline_scenario)
    assert (inserted, updated) == (3, 0)
    assert len(snapshot["runs"]) == 1
    run = snapshot["runs"][0]
    assert run["id"] == run_id
    assert run["status"] == "COMPLETED"
    assert (run["records_inserted"], run["records_updated"]) == (3, 0)
    assert len(snapshot["observations"]) == 3
    assert len(snapshot["quarantines"]) == 1
    rejected = snapshot["quarantines"][0]
    assert rejected["run_id"] == run_id
    assert rejected["reason"]
    assert rejected["raw_ref"] == "value[4]"
    assert all(row["run_id"] == run_id for row in snapshot["observations"])
    assert snapshot["observations"]


def test_pipeline_should_mark_all_rejected_observations_failed_and_keep_quarantine(
    pipeline_scenario: PipelineScenario,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    # Arrange
    response_body = _make_response_body(
        pipeline_scenario,
        invalid_positions=("0", "2", "4", "7"),
    )
    _mock_eurostat_http(monkeypatch, [(200, response_body)])

    # Act and assert
    with pytest.raises(ValueError, match="All trade observations were rejected"):
        Pipeline(pipeline_scenario.settings).run(pipeline_scenario.filters)

    snapshot = _snapshot(pipeline_scenario)
    assert len(snapshot["runs"]) == 1
    run = snapshot["runs"][0]
    assert run["status"] == "FAILED"
    assert run["checksum"] == hashlib.sha256(response_body).hexdigest()
    assert (run["records_inserted"], run["records_updated"]) == (0, 0)
    assert snapshot["observations"] == []
    assert len(snapshot["quarantines"]) == 4
    assert all(row["run_id"] == run["id"] for row in snapshot["quarantines"])
    assert {row["raw_ref"] for row in snapshot["quarantines"]} == {
        "value[0]",
        "value[2]",
        "value[4]",
        "value[7]",
    }
    assert all(row["reason"] for row in snapshot["quarantines"])
    assert len(snapshot["countries"]) == 3
    assert len(snapshot["products"]) == 1


def test_pipeline_should_complete_a_response_without_observations(
    pipeline_scenario: PipelineScenario,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    # Arrange
    response_body = _make_response_body(pipeline_scenario, empty_values=True)
    _mock_eurostat_http(monkeypatch, [(200, response_body)])

    # Act
    run_id, inserted, updated = Pipeline(pipeline_scenario.settings).run(
        pipeline_scenario.filters
    )

    # Assert
    snapshot = _snapshot(pipeline_scenario)
    assert len(snapshot["runs"]) == 1
    run = snapshot["runs"][0]
    assert run["id"] == run_id
    assert run["status"] == "COMPLETED"
    assert (inserted, updated) == (0, 0)
    assert (run["records_inserted"], run["records_updated"]) == (0, 0)
    assert snapshot["observations"] == []
    assert snapshot["quarantines"] == []
    assert len(snapshot["countries"]) == 3
    assert len(snapshot["products"]) == 1


@pytest.mark.parametrize("failure", ["http", "timeout", "invalid_json"])
def test_pipeline_should_record_extraction_failures_without_quarantine(
    pipeline_scenario: PipelineScenario,
    monkeypatch: pytest.MonkeyPatch,
    failure: str,
) -> None:
    # Arrange
    expected_error: type[Exception]
    if failure == "http":
        response_items: list[tuple[int, bytes] | Exception] = [
            (503, b"Eurostat unavailable")
        ]
        expected_error = httpx.HTTPStatusError
    elif failure == "timeout":
        response_items = [httpx.ReadTimeout("simulated Eurostat timeout")]
        expected_error = httpx.ReadTimeout
    else:
        response_items = [(200, b"not valid JSON")]
        expected_error = json.JSONDecodeError

    calls = _mock_eurostat_http(monkeypatch, response_items)

    # Act and assert
    with pytest.raises(expected_error):
        Pipeline(pipeline_scenario.settings).run(pipeline_scenario.filters)

    snapshot = _snapshot(pipeline_scenario)
    assert calls == [(pipeline_scenario.source_url, 3.0)]
    assert len(snapshot["runs"]) == 1
    run = snapshot["runs"][0]
    assert run["status"] == "FAILED"
    assert run["source_url"] == pipeline_scenario.source_url
    assert run["query_hash"] == pipeline_scenario.query_hash
    assert run["checksum"] is None
    assert run["structure_version"] is None
    assert run["source_updated_at"] is None
    assert run["retrieved_at"] is None
    assert (run["records_inserted"], run["records_updated"]) == (0, 0)
    assert snapshot["countries"] == []
    assert snapshot["products"] == []
    assert snapshot["observations"] == []
    assert snapshot["quarantines"] == []


def test_pipeline_should_roll_back_partial_load_when_postgresql_rejects_a_value(
    pipeline_scenario: PipelineScenario,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    # Arrange
    response_body = _make_response_body(
        pipeline_scenario,
        value_overrides={"0": "1e200000"},
    )
    _mock_eurostat_http(monkeypatch, [(200, response_body)])

    # Act and assert
    with pytest.raises(psycopg.errors.NumericValueOutOfRange):
        Pipeline(pipeline_scenario.settings).run(pipeline_scenario.filters)

    snapshot = _snapshot(pipeline_scenario)
    assert len(snapshot["runs"]) == 1
    run = snapshot["runs"][0]
    assert run["status"] == "FAILED"
    assert run["checksum"] == hashlib.sha256(response_body).hexdigest()
    assert (run["records_inserted"], run["records_updated"]) == (0, 0)
    assert snapshot["countries"] == []
    assert snapshot["products"] == []
    assert snapshot["observations"] == []
    assert snapshot["quarantines"] == []
