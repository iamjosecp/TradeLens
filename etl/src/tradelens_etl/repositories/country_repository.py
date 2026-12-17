import psycopg

from tradelens_etl.models.country import Country


class CountryRepository:

    def __init__(self, connection: psycopg.Connection):
        self.connection = connection

    def save_batch(self, countries: list[Country]) -> None:

        sql = """
            INSERT INTO tradelens.country (
                id,
                name,
                description
            )
            VALUES (%(id)s, %(name)s, %(description)s)
            ON CONFLICT (id) DO NOTHING
        """

        records = [country.model_dump() for country in countries]

        with self.connection.cursor() as cursor:
            cursor.executemany(sql, records)