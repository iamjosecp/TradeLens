from typing import Any

from tradelens_etl.models.product import Product


class ProductTransformer:

    def transform(
        self,
        raw_data: dict[str, Any]
    ) -> list[Product]:

        products = raw_data["dimension"]["product"]["category"]["label"]

        return [
            Product(
                id=code,
                name=label[:150],
                description=label
            )
            for code, label in products.items()
        ]