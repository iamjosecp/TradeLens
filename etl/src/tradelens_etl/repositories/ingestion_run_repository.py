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