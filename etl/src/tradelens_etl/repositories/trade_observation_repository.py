import psycopg

from tradelens_etl.models.trade_observation import TradeObservation


class TradeObservationRepository:

    def __init__(self, connection: psycopg.Connection):
        self.connection = connection

    def save_batch(
        self,
        run_id: int,
        observations: list[TradeObservation]
    ) -> tuple[int, int]:

        if not observations:
            return 0, 0

        records = [
            {"run_id": run_id, **observation.model_dump()}
            for observation in observations
        ]

        insert_sql = """
            INSERT INTO tradelens.trade_observation (
                run_id,
                reporter_id,
                partner_id,
                product_id,
                dataset_code,
                frequency,
                flow,
                indicator,
                period,
                value,
                flag
            )
            VALUES (
                %(run_id)s,
                %(reporter_id)s,
                %(partner_id)s,
                %(product_id)s,
                %(dataset_code)s,
                %(frequency)s,
                %(flow)s,
                %(indicator)s,
                %(period)s,
                %(value)s,
                %(flag)s
            )
            ON CONFLICT ON CONSTRAINT uk_trade_observation
            DO NOTHING
        """

        update_sql = """
            UPDATE tradelens.trade_observation AS t
            SET value = %(value)s,
                flag = %(flag)s,
                run_id = %(run_id)s
            WHERE t.dataset_code = %(dataset_code)s
              AND t.frequency = %(frequency)s
              AND t.reporter_id = %(reporter_id)s
              AND t.partner_id = %(partner_id)s
              AND t.product_id = %(product_id)s
              AND t.flow = %(flow)s
              AND t.indicator = %(indicator)s
              AND t.period = %(period)s
              AND (
                  t.value IS DISTINCT FROM %(value)s
                  OR t.flag IS DISTINCT FROM %(flag)s
              )
        """

        with self.connection.cursor() as cursor:

            cursor.executemany(insert_sql, records)
            records_inserted = cursor.rowcount

            cursor.executemany(update_sql, records)
            records_updated = cursor.rowcount

        return records_inserted, records_updated