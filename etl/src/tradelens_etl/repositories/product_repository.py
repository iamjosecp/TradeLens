import psycopg

from tradelens_etl.models.product import Product


class ProductRepository:

    def __init__(self, connection: psycopg.Connection):
        self.connection = connection

    def save_batch(self, products: list[Product]) -> None:

        sql = """
            INSERT INTO tradelens.product (
                id,
                name,
                description
            )
            VALUES (%(id)s, %(name)s, %(description)s)
            ON CONFLICT (id) DO NOTHING
        """

        records = [product.model_dump() for product in products]

        with self.connection.cursor() as cursor:
            cursor.executemany(sql, records)