from collections.abc import Generator
from pathlib import Path

import psycopg
import pytest
from psycopg import sql
from testcontainers.community.postgres import PostgresContainer
from testcontainers.core.container import DockerContainer
from testcontainers.core.network import Network

from tradelens_etl.config import Settings
from tradelens_etl.database.connection import get_connection

REPOSITORY_ROOT = Path(__file__).resolve().parents[3]
BOOTSTRAP_SCRIPT = REPOSITORY_ROOT / "infra" / "postgres" / "bootstrap.sql"
MIGRATIONS_DIRECTORY = (
    REPOSITORY_ROOT / "backend" / "src" / "main" / "resources" / "db" / "migration"
)

POSTGRES_IMAGE = "postgres:17"
FLYWAY_IMAGE = "flyway/flyway:11.14.0-alpine"
DATABASE_NAME = "tradelens"
ADMIN_USER = "postgres"
ADMIN_PASSWORD = "temporary_test_admin_password"
WRITER_USER = "tradelens_writer"
WRITER_PASSWORD = "temporary_test_writer_password"
MIGRATOR_USER = "tradelens_migrator"
MIGRATOR_PASSWORD = "temporary_test_migrator_password"


def _apply_database_bootstrap(host: str, port: int) -> None:
    bootstrap_sql = BOOTSTRAP_SCRIPT.read_text(encoding="utf-8")

    with psycopg.connect(
        host=host,
        port=port,
        dbname=DATABASE_NAME,
        user=ADMIN_USER,
        password=ADMIN_PASSWORD,
    ) as connection:
        connection.execute(bootstrap_sql)
        connection.execute(
            sql.SQL("ALTER ROLE {} PASSWORD {}").format(
                sql.Identifier(WRITER_USER), sql.Literal(WRITER_PASSWORD)
            )
        )
        connection.execute(
            sql.SQL("ALTER ROLE {} PASSWORD {}").format(
                sql.Identifier(MIGRATOR_USER), sql.Literal(MIGRATOR_PASSWORD)
            )
        )


def _apply_flyway_migrations(network: Network) -> None:
    flyway = (
        DockerContainer(FLYWAY_IMAGE)
        .with_network(network)
        .with_volume_mapping(str(MIGRATIONS_DIRECTORY), "/flyway/sql", "ro")
        .with_command(
            [
                "-url=jdbc:postgresql://postgres:5432/tradelens",
                "-schemas=tradelens",
                "-defaultSchema=tradelens",
                f"-user={MIGRATOR_USER}",
                f"-password={MIGRATOR_PASSWORD}",
                "-locations=filesystem:/flyway/sql",
                "-connectRetries=30",
                "migrate",
            ]
        )
    )

    started = False
    try:
        flyway.start()
        started = True
        exit_code = flyway.wait()
        stdout, stderr = flyway.get_logs()
        if exit_code != 0:
            output = (stdout + stderr).decode("utf-8", errors="replace")
            raise RuntimeError(f"Flyway migration failed with exit code {exit_code}:\n{output}")
    finally:
        if started:
            flyway.stop()


@pytest.fixture(scope="session")
def writer_settings() -> Generator[Settings]:
    with Network() as network:
        postgres = (
            PostgresContainer(
                POSTGRES_IMAGE,
                username=ADMIN_USER,
                password=ADMIN_PASSWORD,
                dbname=DATABASE_NAME,
            )
            .with_network(network)
            .with_network_aliases("postgres")
        )

        with postgres:
            host = postgres.get_container_host_ip()
            port = int(postgres.get_exposed_port(5432))
            _apply_database_bootstrap(host, port)
            _apply_flyway_migrations(network)

            yield Settings(
                _env_file=None,
                db_host=host,
                db_port=port,
                db_name=DATABASE_NAME,
                db_user=WRITER_USER,
                db_password=WRITER_PASSWORD,
                eurostat_base_url="https://example.invalid/",
                eurostat_dataset="DS-045409",
            )


@pytest.fixture
def writer_connection(writer_settings: Settings) -> Generator[psycopg.Connection]:
    connection = get_connection(writer_settings)
    try:
        yield connection
    finally:
        connection.rollback()
        connection.close()


@pytest.fixture
def migrator_connection(writer_settings: Settings) -> Generator[psycopg.Connection]:
    settings = Settings(
        _env_file=None,
        db_host=writer_settings.db_host,
        db_port=writer_settings.db_port,
        db_name=writer_settings.db_name,
        db_user=MIGRATOR_USER,
        db_password=MIGRATOR_PASSWORD,
        eurostat_base_url="https://example.invalid/",
        eurostat_dataset="DS-045409",
    )
    connection = get_connection(settings)
    try:
        yield connection
    finally:
        connection.rollback()
        connection.close()
