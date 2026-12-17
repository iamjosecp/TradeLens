import hashlib
import json
from datetime import UTC, datetime
from decimal import Decimal
from pathlib import Path
from urllib.parse import parse_qs, parse_qsl, urlsplit

import httpx
import pytest

from tradelens_etl.config import Settings
from tradelens_etl.extractors import eurostat_extractor as extractor_module
from tradelens_etl.extractors.eurostat_extractor import (
    EurostatExtractor,
    ExtractionResult,
)

MONTHLY_FIXTURE = (
    Path(__file__).resolve().parents[2]
    / "fixtures"
    / "eurostat"
    / "monthly_sparse_object.json"
)
BASE_URL = "https://example.test/eurostat"
DATASET = "ds-045409"
FILTERS = {"freq": "M", "reporter": "ES", "product": "0901"}


def create_extractor(
    base_url: str = BASE_URL,
    dataset: str = DATASET,
    timeout: float = 12.5,
) -> EurostatExtractor:
    settings = Settings(
        db_host="localhost",
        db_name="tradelens_test",
        db_user="etl_test_user",
        db_password="test-only-password",
        eurostat_base_url=base_url,
        eurostat_dataset=dataset,
        http_timeout=timeout,
        _env_file=None,
    )
    return EurostatExtractor(settings)


def create_response(content: bytes, status_code: int = 200) -> httpx.Response:
    request = httpx.Request("GET", f"{BASE_URL}/{DATASET}")
    return httpx.Response(status_code, content=content, request=request)


def test_build_url_should_include_base_url_dataset_filters_and_reserved_parameters() -> None:
    # Arrange
    extractor = create_extractor()
    filters = {**FILTERS, "flow": "1"}

    # Act
    url = extractor.build_url(filters)
    parsed_url = urlsplit(url)
    query_items = parse_qsl(parsed_url.query)

    # Assert
    assert parsed_url.scheme == "https"
    assert parsed_url.netloc == "example.test"
    assert parsed_url.path == "/eurostat/ds-045409"
    assert query_items == [
        ("flow", "1"),
        ("format", "JSON"),
        ("freq", "M"),
        ("lang", "EN"),
        ("product", "0901"),
        ("reporter", "ES"),
    ]


def test_build_url_should_encode_special_characters_in_filter_values() -> None:
    # Arrange
    extractor = create_extractor()
    filter_value = "Côte & Co/US"

    # Act
    url = extractor.build_url({"partner": filter_value})
    query = urlsplit(url).query

    # Assert
    assert parse_qs(query)["partner"] == [filter_value]
    assert "C%C3%B4te+%26+Co%2FUS" in query


def test_build_url_should_be_deterministic_for_equivalent_filter_orderings() -> None:
    # Arrange
    extractor = create_extractor()
    first_filters = {"reporter": "ES", "freq": "M", "product": "0901"}
    reordered_filters = {"product": "0901", "reporter": "ES", "freq": "M"}

    # Act
    first_url = extractor.build_url(first_filters)
    reordered_url = extractor.build_url(reordered_filters)

    # Assert
    assert first_url == reordered_url


def test_build_url_should_reject_empty_filters() -> None:
    # Arrange
    extractor = create_extractor()

    # Act and assert
    with pytest.raises(ValueError, match="Eurostat requires filters"):
        extractor.build_url({})


def test_build_url_should_override_reserved_format_and_language_filters() -> None:
    # Arrange
    extractor = create_extractor()

    # Act
    url = extractor.build_url({"reporter": "ES", "format": "TSV", "lang": "FR"})
    query = parse_qs(urlsplit(url).query)

    # Assert
    assert query == {
        "format": ["JSON"],
        "lang": ["EN"],
        "reporter": ["ES"],
    }


def test_extract_should_get_configured_url_and_timeout_and_preserve_json_stat_response(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    # Arrange
    extractor = create_extractor(timeout=17.25)
    original_bytes = MONTHLY_FIXTURE.read_bytes()
    response = create_response(original_bytes)
    calls: list[tuple[str, float]] = []

    def fake_get(url: str, timeout: float) -> httpx.Response:
        calls.append((url, timeout))
        return response

    monkeypatch.setattr(extractor_module.httpx, "get", fake_get)

    # Act
    result = extractor.extract(FILTERS)

    # Assert
    assert calls == [(extractor.build_url(FILTERS), 17.25)]
    assert isinstance(result, ExtractionResult)
    assert result.data == json.loads(original_bytes, parse_float=Decimal)
    assert result.data["class"] == "dataset"
    assert result.data["version"] == "2.0"
    assert result.data["dimension"]["reporter"]["category"]["label"] == {
        "ES": "Spain"
    }
    expected_value = Decimal("123456789012345678.123456789012345678")
    assert result.data["value"]["0"] == expected_value
    assert result.data["value"]["0"].as_tuple() == expected_value.as_tuple()
    assert result.checksum == hashlib.sha256(original_bytes).hexdigest()
    assert isinstance(result.retrieved_at, datetime)
    assert result.retrieved_at.tzinfo is UTC


def test_extract_should_hash_original_response_bytes_for_identical_and_distinct_content(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    # Arrange
    extractor = create_extractor()
    original_bytes = MONTHLY_FIXTURE.read_bytes()
    whitespace_variant = original_bytes + b"\n"
    responses = iter(
        [
            create_response(original_bytes),
            create_response(original_bytes),
            create_response(whitespace_variant),
        ]
    )
    monkeypatch.setattr(extractor_module.httpx, "get", lambda *args, **kwargs: next(responses))

    # Act
    first_result = extractor.extract(FILTERS)
    identical_result = extractor.extract(FILTERS)
    distinct_result = extractor.extract(FILTERS)

    # Assert
    assert first_result.checksum == identical_result.checksum
    assert first_result.checksum == hashlib.sha256(original_bytes).hexdigest()
    assert distinct_result.checksum == hashlib.sha256(whitespace_variant).hexdigest()
    assert first_result.checksum != distinct_result.checksum
    assert first_result.data == distinct_result.data


@pytest.mark.parametrize("status_code", [400, 404, 429, 500, 503])
def test_extract_should_propagate_http_status_errors(
    monkeypatch: pytest.MonkeyPatch,
    status_code: int,
) -> None:
    # Arrange
    extractor = create_extractor()
    monkeypatch.setattr(
        extractor_module.httpx,
        "get",
        lambda *args, **kwargs: create_response(b"{}", status_code=status_code),
    )

    # Act and assert
    with pytest.raises(httpx.HTTPStatusError) as error:
        extractor.extract(FILTERS)

    assert error.value.response.status_code == status_code


@pytest.mark.parametrize(
    "error_type",
    [httpx.ConnectTimeout, httpx.ReadTimeout, httpx.ConnectError],
    ids=["connect-timeout", "read-timeout", "connection-error"],
)
def test_extract_should_propagate_httpx_request_errors(
    monkeypatch: pytest.MonkeyPatch,
    error_type: type[httpx.RequestError],
) -> None:
    # Arrange
    extractor = create_extractor()
    request = httpx.Request("GET", f"{BASE_URL}/{DATASET}")
    request_error = error_type("simulated request failure", request=request)
    calls = 0

    def failing_get(*args: object, **kwargs: object) -> httpx.Response:
        nonlocal calls
        calls += 1
        raise request_error

    monkeypatch.setattr(extractor_module.httpx, "get", failing_get)

    # Act and assert
    with pytest.raises(error_type) as error:
        extractor.extract(FILTERS)

    assert error.value is request_error
    assert calls == 1


@pytest.mark.parametrize(
    "content",
    [b"", b"{invalid json", b"<html><body>Unavailable</body></html>"],
    ids=["empty", "malformed-json", "html-response"],
)
def test_extract_should_reject_non_json_response_bodies(
    monkeypatch: pytest.MonkeyPatch,
    content: bytes,
) -> None:
    # Arrange
    extractor = create_extractor()
    monkeypatch.setattr(
        extractor_module.httpx,
        "get",
        lambda *args, **kwargs: create_response(content),
    )

    # Act and assert
    with pytest.raises(json.JSONDecodeError):
        extractor.extract(FILTERS)


@pytest.mark.parametrize(
    "content",
    [b"[]", b'{"class":"table"}', b'{"version":"2.0"}'],
    ids=["json-array", "wrong-class", "missing-class"],
)
def test_extract_should_reject_json_that_is_not_a_dataset(
    monkeypatch: pytest.MonkeyPatch,
    content: bytes,
) -> None:
    # Arrange
    extractor = create_extractor()
    monkeypatch.setattr(
        extractor_module.httpx,
        "get",
        lambda *args, **kwargs: create_response(content),
    )

    # Act and assert
    with pytest.raises(ValueError, match="Invalid Eurostat response"):
        extractor.extract(FILTERS)
