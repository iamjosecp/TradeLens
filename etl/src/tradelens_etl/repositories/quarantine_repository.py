import psycopg

from tradelens_etl.models.quarantine import Quarantine


class QuarantineRepository:

    def __init__(self, connection: psycopg.Connection):
        self.connection = connection

    def save_batch(
        self,
        run_id: int,
        rejected: list[Quarantine]
    ) -> None:

        sql = """
            INSERT INTO tradelens.quarantine (
                run_id,
                reason,
                raw_ref
            )
            VALUES (%(run_id)s, %(reason)s, %(raw_ref)s)
        """

        records = [
            {"run_id": run_id, **record.model_dump()}
            for record in rejected
        ]

        with self.connection.cursor() as cursor:
            cursor.executemany(sql, records)
