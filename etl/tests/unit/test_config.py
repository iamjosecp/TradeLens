from pathlib import Path

import pytest
from pydantic import ValidationError

from tradelens_etl.config import Settings

SETTING_ENV_NAMES = (
    "DB_HOST",
    "DB_PORT",
    "DB_NAME",
    "DB_USER",
    "DB_PASSWORD",
    "EUROSTAT_BASE_URL",
    "EUROSTAT_DATASET",
    "HTTP_TIMEOUT",
)

REQUIRED_ENV_VALUES = {
    "DB_HOST": "localhost",
    "DB_NAME": "tradelens_test",
    "DB_USER": "etl_test_user",
    "DB_PASSWORD": "test-only-password",
    "EUROSTAT_BASE_URL": "https://example.test/eurostat",
    "EUROSTAT_DATASET": "DS-045409",
}


@pytest.fixture(autouse=True)
def clear_settings_environment(monkeypatch: pytest.MonkeyPatch) -> None:
    for env_name in SETTING_ENV_NAMES:
        monkeypatch.delenv(env_name, raising=False)


def set_required_environment(monkeypatch: pytest.MonkeyPatch) -> None:
    for env_name, value in REQUIRED_ENV_VALUES.items():
        monkeypatch.setenv(env_name, value)


def write_env_file(path: Path, values: dict[str, str]) -> Path:
    path.write_text(
        "\n".join(f"{name}={value}" for name, value in values.items()),
        encoding="utf-8",
    )
    return path


def test_settings_should_load_values_from_environment(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    # Arrange
    set_required_environment(monkeypatch)
    monkeypatch.setenv("DB_PORT", "5544")
    monkeypatch.setenv("HTTP_TIMEOUT", "12.5")

    # Act
    settings = Settings(_env_file=None)

    # Assert
    assert settings.db_host == "localhost"
    assert settings.db_name == "tradelens_test"
    assert settings.db_user == "etl_test_user"
    assert settings.eurostat_base_url == "https://example.test/eurostat"
    assert settings.eurostat_dataset == "DS-045409"
    assert settings.db_port == 5544
    assert settings.http_timeout == 12.5


def test_settings_should_load_values_from_explicit_dotenv_file(tmp_path: Path) -> None:
    # Arrange
    env_values = {
        **REQUIRED_ENV_VALUES,
        "DB_PORT": "5545",
        "HTTP_TIMEOUT": "18.75",
    }
    env_file = write_env_file(tmp_path / "settings.env", env_values)

    # Act
    settings = Settings(_env_file=env_file)

    # Assert
    assert settings.db_host == "localhost"
    assert settings.db_port == 5545
    assert settings.http_timeout == 18.75
    assert settings.eurostat_base_url == "https://example.test/eurostat"
    assert settings.eurostat_dataset == "DS-045409"


def test_settings_should_use_defined_defaults_when_optional_values_are_absent(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    # Arrange
    set_required_environment(monkeypatch)

    # Act
    settings = Settings(_env_file=None)

    # Assert
    assert settings.db_port == 5432
    assert settings.http_timeout == 30.0


def test_settings_should_prioritize_environment_values_over_dotenv(
    monkeypatch: pytest.MonkeyPatch,
    tmp_path: Path,
) -> None:
    # Arrange
    env_values = {**REQUIRED_ENV_VALUES, "DB_HOST": "dotenv-host", "DB_PORT": "5440"}
    env_file = write_env_file(tmp_path / ".env", env_values)
    monkeypatch.setenv("DB_HOST", "environment-host")
    monkeypatch.setenv("DB_PORT", "6540")

    # Act
    settings = Settings(_env_file=env_file)

    # Assert
    assert settings.db_host == "environment-host"
    assert settings.db_port == 6540


def test_settings_should_report_missing_required_environment_values() -> None:
    # Arrange
    required_fields = {
        "db_host",
        "db_name",
        "db_user",
        "db_password",
        "eurostat_base_url",
        "eurostat_dataset",
    }

    # Act and assert
    with pytest.raises(ValidationError) as error:
        Settings(_env_file=None)

    assert {item["loc"][0] for item in error.value.errors()} == required_fields


def test_settings_should_convert_environment_numeric_values(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    # Arrange
    set_required_environment(monkeypatch)
    monkeypatch.setenv("DB_PORT", "6432")
    monkeypatch.setenv("HTTP_TIMEOUT", "8.25")

    # Act
    settings = Settings(_env_file=None)

    # Assert
    assert settings.db_port == 6432
    assert settings.http_timeout == 8.25


@pytest.mark.parametrize(
    ("env_name", "invalid_value"),
    [("DB_PORT", "not-an-integer"), ("HTTP_TIMEOUT", "not-a-number")],
)
def test_settings_should_reject_incompatible_numeric_values(
    monkeypatch: pytest.MonkeyPatch,
    env_name: str,
    invalid_value: str,
) -> None:
    # Arrange
    set_required_environment(monkeypatch)
    monkeypatch.setenv(env_name, invalid_value)

    # Act and assert
    with pytest.raises(ValidationError):
        Settings(_env_file=None)


def test_settings_should_keep_database_password_secret_and_hide_it_from_repr(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    # Arrange
    set_required_environment(monkeypatch)
    password = REQUIRED_ENV_VALUES["DB_PASSWORD"]

    # Act
    settings = Settings(_env_file=None)

    # Assert
    assert settings.db_password.get_secret_value() == password
    assert password not in repr(settings)
