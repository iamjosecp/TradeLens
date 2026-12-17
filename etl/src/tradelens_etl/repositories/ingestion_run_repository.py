from datetime import datetime

import psycopg


class IngestionRunRepository:

    def __init__(self, connection: psycopg.Connection):
        self.connection = connection

    def create_run(
        self,
        source: str,
        dataset_code: str,
        source_url: str,
        query_hash: str,
        status: str
    ) -> int:

        sql = """
            INSERT INTO tradelens.ingestion_run (
                source,
                dataset_code,
                source_url,
                query_hash,
                status
            )
            VALUES (%s, %s, %s, %s, %s)
            RETURNING id
        """

        with self.connection.cursor() as cursor:
            cursor.execute(
                sql,
                (
                    source,
                    dataset_code,
                    source_url,
                    query_hash,
                    status
                )
            )

            result = cursor.fetchone()

            if result is None:
                raise RuntimeError("Could not create ingestion run")

            return result[0]


    def update_metadata(
        self,
        run_id: int,
        structure_version: str | None,
        checksum: str | None,
        source_updated_at: datetime | None,
        retrieved_at: datetime
    ) -> None:

        sql = """
            UPDATE tradelens.ingestion_run
            SET structure_version = %s,
                checksum = %s,
                source_updated_at = %s,
                retrieved_at = %s
            WHERE id = %s
        """

        with self.connection.cursor() as cursor:
            cursor.execute(
                sql,
                (
                    structure_version,
                    checksum,
                    source_updated_at,
                    retrieved_at,
                    run_id
                )
            )

    def finish_run(
        self,
        run_id: int,
        status: str,
        records_inserted: int,
        records_updated: int
    ) -> None:

        sql = """
            UPDATE tradelens.ingestion_run
            SET status = %s,
                records_inserted = %s,
                records_updated = %s
            WHERE id = %s
        """

        with self.connection.cursor() as cursor:
            cursor.execute(
                sql,
                (
                    status,
                    records_inserted,
                    records_updated,
                    run_id
                )
            )