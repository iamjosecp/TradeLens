from __future__ import annotations

import hashlib
import json
import logging
from datetime import UTC, date, datetime
from decimal import Decimal
from pathlib import Path
from types import TracebackType
from typing import Any, Self
from unittest.mock import Mock, call

import pytest

from tradelens_etl import pipeline as pipeline_module
from tradelens_etl.config import Settings
from tradelens_etl.extractors.eurostat_extractor import ExtractionResult
from tradelens_etl.models.country import Country
from tradelens_etl.models.product import Product
from tradelens_etl.models.quarantine import Quarantine
from tradelens_etl.models.trade_observation import TradeObservation

MONTHLY_FIXTURE = (
    Path(__file__).resolve().parents[1]
    / "fixtures"
    / "eurostat"
    / "monthly_sparse_object.json"
)
RUN_ID = 73
DATASET = "DS-045409"
SOURCE_URL = "https://example.test/eurostat/DS-045409?freq=M&reporter=ES"
FILTERS = {"freq": "M", "reporter": "ES"}
SOURCE_UPDATED_AT = "2025-02-03T04:05:06+00:00"
PARSED_SOURCE_UPDATED_AT = datetime.fromisoformat(SOURCE_UPDATED_AT)
RETRIEVED_AT = datetime(2025, 2, 4, 7, 8, 9, tzinfo=UTC)


class FakeConnectionContext:
    def __init__(self, index: int):
        self.index = index
        self.entered = False
        self.exit_exception: type[BaseException] | None = None

    def __enter__(self) -> Self:
        self.entered = True
        return self

    def __exit__(
        self,
        exc_type: type[BaseException] | None,
        exc_value: BaseException | None,
        traceback: TracebackType | None,
    ) -> bool:
        self.exit_exception = exc_type
        return False


class PipelineHarness:
    def __init__(self, monkeypatch: pytest.MonkeyPatch):
        self.settings = Settings(
            db_host="localhost",
            db_name="tradelens_test",
            db_user="etl_test_user",
            db_password="test-only-password",
            eurostat_base_url="https://example.test/eurostat",
            eurostat_dataset=DATASET,
            _env_file=None,
        )
        self.raw_data: dict[str, Any] = json.loads(
            MONTHLY_FIXTURE.read_text(encoding="utf-8")
        )
        self.raw_data["updated"] = SOURCE_UPDATED_AT
        self.raw_data["extension"] = {"datastructure": {"version": "2.1"}}
        self.extraction_result = ExtractionResult(
            data=self.raw_data,
            checksum="fixture-checksum",
            retrieved_at=RETRIEVED_AT,
        )
        self.countries = [Country(id="ES", name="Spain", description="Spain")]
        self.products = [Product(id="0901", name="Coffee", description="Coffee")]
        self.observations = [
            TradeObservation(
                reporter_id="ES",
                partner_id="FR",
                product_id="0901",
                dataset_code=DATASET,
                frequency="M",
                flow="1",
                indicator="VALUE_IN_EUROS",
                period=date(2025, 1, 1),
                value=Decimal("12.50"),
            )
        ]
        self.rejected = [Quarantine(reason="Invalid observation", raw_ref="value[1]")]
        self.filters = FILTERS.copy()

        self.extractor = Mock(name="eurostat_extractor")
        self.extractor.build_url.return_value = SOURCE_URL
        self.extractor.extract.return_value = self.extraction_result
        self.country_transformer = Mock(name="country_transformer")
        self.country_transformer.transform.return_value = self.countries
        self.product_transformer = Mock(name="product_transformer")
        self.product_transformer.transform.return_value = self.products
        self.trade_transformer = Mock(name="trade_transformer")
        self.trade_transformer.transform.return_value = (self.observations, [])

        self.trace = Mock(name="pipeline_trace")
        self.trace.attach_mock(self.extractor.build_url, "build_url")
        self.trace.attach_mock(self.extractor.extract, "extract")
        self.trace.attach_mock(self.country_transformer.transform, "transform_countries")
        self.trace.attach_mock(self.product_transformer.transform, "transform_products")
        self.trace.attach_mock(self.trade_transformer.transform, "transform_observations")

        self.operation_mocks: dict[str, Mock] = {}
        operation_defaults = {
            "create_run": RUN_ID,
            "update_metadata": None,
            "finish_run": None,
            "save_countries": None,
            "save_products": None,
            "save_observations": (2, 1),
            "save_quarantine": None,
        }
        for operation_name, return_value in operation_defaults.items():
            operation = Mock(name=operation_name, return_value=return_value)
            self.trace.attach_mock(operation, operation_name)
            self.operation_mocks[operation_name] = operation

        self.repository_instances: dict[str, list[Mock]] = {
            "ingestion": [],
            "country": [],
            "product": [],
            "trade": [],
            "quarantine": [],
        }
        self.connection_contexts: list[FakeConnectionContext] = []

        monkeypatch.setattr(
            pipeline_module,
            "EurostatExtractor",
            lambda settings: self.extractor,
        )
        monkeypatch.setattr(
            pipeline_module,
            "CountryTransformer",
            lambda: self.country_transformer,
        )
        monkeypatch.setattr(
            pipeline_module,
            "ProductTransformer",
            lambda: self.product_transformer,
        )
        monkeypatch.setattr(
            pipeline_module,
            "TradeTransformer",
            lambda: self.trade_transformer,
        )

        monkeypatch.setattr(
            pipeline_module,
            "IngestionRunRepository",
            self.repository_factory(
                "ingestion",
                {
                    "create_run": "create_run",
                    "update_metadata": "update_metadata",
                    "finish_run": "finish_run",
                },
            ),
        )
        monkeypatch.setattr(
            pipeline_module,
            "CountryRepository",
            self.repository_factory("country", {"save_batch": "save_countries"}),
        )
        monkeypatch.setattr(
            pipeline_module,
            "ProductRepository",
            self.repository_factory("product", {"save_batch": "save_products"}),
        )
        monkeypatch.setattr(
            pipeline_module,
            "TradeObservationRepository",
            self.repository_factory("trade", {"save_batch": "save_observations"}),
        )
        monkeypatch.setattr(
            pipeline_module,
            "QuarantineRepository",
            self.repository_factory("quarantine", {"save_batch": "save_quarantine"}),
        )
        monkeypatch.setattr(pipeline_module, "get_connection", self.get_connection)

        self.pipeline = pipeline_module.Pipeline(self.settings)

    def repository_factory(self, name: str, methods: dict[str, str]):
        def create_repository(connection: FakeConnectionContext) -> Mock:
            repository = Mock(name=f"{name}_repository")
            repository.connection = connection
            self.repository_instances[name].append(repository)
            for method_name, operation_name in methods.items():
                setattr(repository, method_name, self.operation_mocks[operation_name])
            return repository

        return create_repository

    def get_connection(self, settings: Settings) -> FakeConnectionContext:
        assert settings is self.settings
        connection = FakeConnectionContext(len(self.connection_contexts))
        self.connection_contexts.append(connection)
        return connection


@pytest.fixture
def harness(monkeypatch: pytest.MonkeyPatch) -> PipelineHarness:
    return PipelineHarness(monkeypatch)


def test_run_should_coordinate_ingestion_and_load_in_order(
    harness: PipelineHarness,
    caplog: pytest.LogCaptureFixture,
) -> None:
    # Arrange
    caplog.set_level(logging.INFO, logger="tradelens_etl.pipeline")
    expected_query_hash = hashlib.sha256(SOURCE_URL.encode("utf-8")).hexdigest()

    # Act
    result = harness.pipeline.run(harness.filters)

    # Assert
    assert result == (RUN_ID, 2, 1)
    harness.extractor.build_url.assert_called_once_with(harness.filters)
    harness.operation_mocks["create_run"].assert_called_once_with(
        source="ESTAT",
        dataset_code=DATASET,
        source_url=SOURCE_URL,
        query_hash=expected_query_hash,
        status="RUNNING",
    )
    harness.extractor.extract.assert_called_once_with(harness.filters)
    harness.operation_mocks["update_metadata"].assert_called_once_with(
        RUN_ID,
        "2.1",
        "fixture-checksum",
        PARSED_SOURCE_UPDATED_AT,
        RETRIEVED_AT,
    )
    harness.country_transformer.transform.assert_called_once_with(harness.raw_data)
    harness.product_transformer.transform.assert_called_once_with(harness.raw_data)
    harness.trade_transformer.transform.assert_called_once_with(harness.raw_data, DATASET)
    harness.operation_mocks["save_countries"].assert_called_once_with(harness.countries)
    harness.operation_mocks["save_products"].assert_called_once_with(harness.products)
    harness.operation_mocks["save_observations"].assert_called_once_with(
        RUN_ID,
        harness.observations,
    )
    harness.operation_mocks["save_quarantine"].assert_not_called()
    harness.operation_mocks["finish_run"].assert_called_once_with(
        RUN_ID,
        "COMPLETED",
        2,
        1,
    )

    trace_names = [mock_call[0] for mock_call in harness.trace.mock_calls]
    assert trace_names == [
        "build_url",
        "create_run",
        "extract",
        "update_metadata",
        "transform_countries",
        "transform_products",
        "transform_observations",
        "save_countries",
        "save_products",
        "save_observations",
        "finish_run",
    ]

    assert len(harness.connection_contexts) == 3
    registration_connection, metadata_connection, load_connection = (
        harness.connection_contexts
    )
    assert [
        repository.connection
        for repository in harness.repository_instances["ingestion"]
    ] == [registration_connection, metadata_connection, load_connection]
    assert registration_connection is not metadata_connection
    assert metadata_connection is not load_connection
    for repository_type in ("country", "product", "trade", "quarantine"):
        assert harness.repository_instances[repository_type][0].connection is load_connection
    assert all(connection.entered for connection in harness.connection_contexts)
    assert all(connection.exit_exception is None for connection in harness.connection_contexts)

    assert "Starting ingestion pipeline" in caplog.text
    assert f"Ingestion registered: {RUN_ID}" in caplog.text
    assert "Extracting Eurostat data" in caplog.text
    assert "Transforming data" in caplog.text
    assert "Loading data into PostgreSQL" in caplog.text
    assert f"Ingestion {RUN_ID} completed" in caplog.text


@pytest.mark.parametrize("counts", [(3, 0), (0, 2), (0, 0), (4, 5)])
def test_run_should_return_inserted_and_updated_counts(
    harness: PipelineHarness,
    counts: tuple[int, int],
) -> None:
    # Arrange
    harness.operation_mocks["save_observations"].return_value = counts

    # Act
    result = harness.pipeline.run(harness.filters)

    # Assert
    assert result == (RUN_ID, *counts)
    harness.operation_mocks["finish_run"].assert_called_once_with(
        RUN_ID,
        "COMPLETED",
        *counts,
    )


def test_run_should_complete_partially_valid_data_and_quarantine_rejected_records(
    harness: PipelineHarness,
    caplog: pytest.LogCaptureFixture,
) -> None:
    # Arrange
    caplog.set_level(logging.WARNING, logger="tradelens_etl.pipeline")
    harness.trade_transformer.transform.return_value = (
        harness.observations,
        harness.rejected,
    )

    # Act
    result = harness.pipeline.run(harness.filters)

    # Assert
    assert result == (RUN_ID, 2, 1)
    harness.operation_mocks["save_observations"].assert_called_once_with(
        RUN_ID,
        harness.observations,
    )
    harness.operation_mocks["save_quarantine"].assert_called_once_with(
        RUN_ID,
        harness.rejected,
    )
    harness.operation_mocks["finish_run"].assert_called_once_with(
        RUN_ID,
        "COMPLETED",
        2,
        1,
    )
    trace_names = [mock_call[0] for mock_call in harness.trace.mock_calls]
    assert trace_names.index("save_observations") < trace_names.index("save_quarantine")
    assert trace_names.index("save_quarantine") < trace_names.index("finish_run")
    assert "Found 1 invalid observations" in caplog.text
    assert "Saved 1 observations to quarantine" in caplog.text


def test_run_with_no_observations_should_complete_with_zero_counts_and_warning(
    harness: PipelineHarness,
    caplog: pytest.LogCaptureFixture,
) -> None:
    # Arrange
    caplog.set_level(logging.WARNING, logger="tradelens_etl.pipeline")
    harness.trade_transformer.transform.return_value = ([], [])
    harness.operation_mocks["save_observations"].return_value = (0, 0)

    # Act
    result = harness.pipeline.run(harness.filters)

    # Assert
    assert result == (RUN_ID, 0, 0)
    harness.operation_mocks["save_observations"].assert_called_once_with(RUN_ID, [])
    harness.operation_mocks["save_quarantine"].assert_not_called()
    harness.operation_mocks["finish_run"].assert_called_once_with(
        RUN_ID,
        "COMPLETED",
        0,
        0,
    )
    assert "No valid trade observations found" in caplog.text


def test_run_with_only_rejected_observations_should_quarantine_then_raise(
    harness: PipelineHarness,
    caplog: pytest.LogCaptureFixture,
) -> None:
    # Arrange
    caplog.set_level(logging.WARNING, logger="tradelens_etl.pipeline")
    harness.trade_transformer.transform.return_value = ([], harness.rejected)
    harness.operation_mocks["save_observations"].return_value = (0, 0)

    # Act and assert
    with pytest.raises(ValueError, match="All trade observations were rejected"):
        harness.pipeline.run(harness.filters)

    harness.operation_mocks["save_observations"].assert_called_once_with(RUN_ID, [])
    harness.operation_mocks["save_quarantine"].assert_called_once_with(
        RUN_ID,
        harness.rejected,
    )
    harness.operation_mocks["finish_run"].assert_called_once_with(
        RUN_ID,
        "FAILED",
        0,
        0,
    )
    trace_names = [mock_call[0] for mock_call in harness.trace.mock_calls]
    assert trace_names.index("save_quarantine") < trace_names.index("finish_run")
    assert "Ingestion 73 failed: all observations were rejected" in caplog.text
    assert len(harness.connection_contexts) == 3


def test_run_should_propagate_url_error_without_creating_an_ingestion(
    harness: PipelineHarness,
) -> None:
    # Arrange
    url_error = ValueError("could not build source URL")
    harness.extractor.build_url.side_effect = url_error

    # Act and assert
    with pytest.raises(ValueError) as error:
        harness.pipeline.run(harness.filters)

    assert error.value is url_error
    harness.operation_mocks["create_run"].assert_not_called()
    harness.operation_mocks["finish_run"].assert_not_called()
    assert harness.connection_contexts == []


def test_run_should_not_update_status_when_ingestion_creation_fails(
    harness: PipelineHarness,
) -> None:
    # Arrange
    creation_error = RuntimeError("could not create ingestion run")
    harness.operation_mocks["create_run"].side_effect = creation_error

    # Act and assert
    with pytest.raises(RuntimeError) as error:
        harness.pipeline.run(harness.filters)

    assert error.value is creation_error
    harness.extractor.extract.assert_not_called()
    harness.operation_mocks["finish_run"].assert_not_called()
    assert len(harness.connection_contexts) == 1
    assert harness.connection_contexts[0].exit_exception is RuntimeError


def test_run_should_mark_existing_ingestion_failed_when_extraction_fails(
    harness: PipelineHarness,
    caplog: pytest.LogCaptureFixture,
) -> None:
    # Arrange
    caplog.set_level(logging.ERROR, logger="tradelens_etl.pipeline")
    extraction_error = RuntimeError("Eurostat unavailable")
    harness.extractor.extract.side_effect = extraction_error

    # Act and assert
    with pytest.raises(RuntimeError) as error:
        harness.pipeline.run(harness.filters)

    assert error.value is extraction_error
    harness.operation_mocks["finish_run"].assert_called_once_with(
        RUN_ID,
        "FAILED",
        0,
        0,
    )
    harness.operation_mocks["update_metadata"].assert_not_called()
    harness.country_transformer.transform.assert_not_called()
    harness.operation_mocks["save_countries"].assert_not_called()
    assert f"Ingestion {RUN_ID} failed" in caplog.text
    assert len(harness.connection_contexts) == 2


def test_run_should_mark_failed_when_source_update_metadata_is_invalid(
    harness: PipelineHarness,
) -> None:
    # Arrange
    harness.raw_data["updated"] = "not-a-date"

    # Act and assert
    with pytest.raises(ValueError):
        harness.pipeline.run(harness.filters)

    harness.operation_mocks["update_metadata"].assert_not_called()
    harness.operation_mocks["finish_run"].assert_called_once_with(
        RUN_ID,
        "FAILED",
        0,
        0,
    )


def test_run_should_mark_failed_when_metadata_update_fails(
    harness: PipelineHarness,
) -> None:
    # Arrange
    metadata_error = RuntimeError("metadata update failed")
    harness.operation_mocks["update_metadata"].side_effect = metadata_error

    # Act and assert
    with pytest.raises(RuntimeError) as error:
        harness.pipeline.run(harness.filters)

    assert error.value is metadata_error
    harness.operation_mocks["finish_run"].assert_called_once_with(
        RUN_ID,
        "FAILED",
        0,
        0,
    )
    assert harness.connection_contexts[1].exit_exception is RuntimeError


@pytest.mark.parametrize(
    ("stage", "stages_not_called"),
    [
        ("country", ("product", "trade")),
        ("product", ("trade",)),
        ("trade", ()),
    ],
)
def test_run_should_mark_failed_and_stop_after_transformer_error(
    harness: PipelineHarness,
    stage: str,
    stages_not_called: tuple[str, ...],
) -> None:
    # Arrange
    transformation_error = RuntimeError(f"{stage} transformation failed")
    transformers = {
        "country": harness.country_transformer.transform,
        "product": harness.product_transformer.transform,
        "trade": harness.trade_transformer.transform,
    }
    transformers[stage].side_effect = transformation_error

    # Act and assert
    with pytest.raises(RuntimeError) as error:
        harness.pipeline.run(harness.filters)

    assert error.value is transformation_error
    for later_stage in stages_not_called:
        transformers[later_stage].assert_not_called()
    harness.operation_mocks["save_countries"].assert_not_called()
    harness.operation_mocks["save_products"].assert_not_called()
    harness.operation_mocks["save_observations"].assert_not_called()
    harness.operation_mocks["finish_run"].assert_called_once_with(
        RUN_ID,
        "FAILED",
        0,
        0,
    )


@pytest.mark.parametrize(
    ("operation_name", "with_rejected", "expected_prior_operations"),
    [
        ("save_countries", False, ()),
        ("save_products", False, ("save_countries",)),
        ("save_observations", False, ("save_countries", "save_products")),
        (
            "save_quarantine",
            True,
            ("save_countries", "save_products", "save_observations"),
        ),
    ],
)
def test_run_should_mark_failed_and_exit_load_context_on_repository_error(
    harness: PipelineHarness,
    operation_name: str,
    with_rejected: bool,
    expected_prior_operations: tuple[str, ...],
) -> None:
    # Arrange
    repository_error = RuntimeError(f"{operation_name} failed")
    harness.operation_mocks[operation_name].side_effect = repository_error
    if with_rejected:
        harness.trade_transformer.transform.return_value = (
            harness.observations,
            harness.rejected,
        )

    # Act and assert
    with pytest.raises(RuntimeError) as error:
        harness.pipeline.run(harness.filters)

    assert error.value is repository_error
    for prior_operation in expected_prior_operations:
        assert harness.operation_mocks[prior_operation].called
    harness.operation_mocks["finish_run"].assert_called_once_with(
        RUN_ID,
        "FAILED",
        0,
        0,
    )
    assert len(harness.connection_contexts) == 4
    load_connection = harness.connection_contexts[2]
    failure_connection = harness.connection_contexts[3]
    assert load_connection.exit_exception is RuntimeError
    assert failure_connection.exit_exception is None
    for repository_type in ("country", "product", "trade", "quarantine"):
        assert harness.repository_instances[repository_type][0].connection is load_connection


def test_run_should_preserve_original_error_when_completed_status_update_fails(
    harness: PipelineHarness,
) -> None:
    # Arrange
    completion_error = RuntimeError("could not mark run completed")
    harness.operation_mocks["finish_run"].side_effect = [completion_error, None]

    # Act and assert
    with pytest.raises(RuntimeError) as error:
        harness.pipeline.run(harness.filters)

    assert error.value is completion_error
    assert harness.operation_mocks["finish_run"].call_args_list == [
        call(RUN_ID, "COMPLETED", 2, 1),
        call(RUN_ID, "FAILED", 0, 0),
    ]
    assert harness.connection_contexts[2].exit_exception is RuntimeError
    assert harness.connection_contexts[3].exit_exception is None


def test_run_should_not_hide_original_error_if_failed_status_update_also_fails(
    harness: PipelineHarness,
    caplog: pytest.LogCaptureFixture,
) -> None:
    # Arrange
    caplog.set_level(logging.ERROR, logger="tradelens_etl.pipeline")
    extraction_error = RuntimeError("extract failed first")
    failed_update_error = RuntimeError("failed status update also failed")
    harness.extractor.extract.side_effect = extraction_error

    def fail_status_update(
        run_id: int,
        status: str,
        records_inserted: int,
        records_updated: int,
    ) -> None:
        if status == "FAILED":
            raise failed_update_error

    harness.operation_mocks["finish_run"].side_effect = fail_status_update

    # Act and assert
    with pytest.raises(RuntimeError) as error:
        harness.pipeline.run(harness.filters)

    assert error.value is extraction_error
    assert "Could not update ingestion 73 status" in caplog.text
    assert failed_update_error is not error.value
