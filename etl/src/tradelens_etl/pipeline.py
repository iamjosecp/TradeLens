import hashlib
import logging
from datetime import datetime

from tradelens_etl.config import Settings
from tradelens_etl.database.connection import get_connection
from tradelens_etl.extractors.eurostat_extractor import EurostatExtractor
from tradelens_etl.repositories.country_repository import CountryRepository
from tradelens_etl.repositories.ingestion_run_repository import (
    IngestionRunRepository,
)
from tradelens_etl.repositories.product_repository import ProductRepository
from tradelens_etl.repositories.quarantine_repository import (
    QuarantineRepository,
)
from tradelens_etl.repositories.trade_observation_repository import (
    TradeObservationRepository,
)
from tradelens_etl.transformers.country_transformer import CountryTransformer
from tradelens_etl.transformers.product_transformer import ProductTransformer
from tradelens_etl.transformers.trade_transformer import TradeTransformer

logger = logging.getLogger(__name__)


class Pipeline:

    def __init__(self, settings: Settings):
        self.settings = settings

        self.extractor = EurostatExtractor(settings)

        self.country_transformer = CountryTransformer()
        self.product_transformer = ProductTransformer()
        self.trade_transformer = TradeTransformer()

    def run(self, filters: dict[str, str]) -> tuple[int, int, int]:

        logger.info("Starting ingestion pipeline")

        source_url = self.extractor.build_url(filters)

        query_hash = hashlib.sha256(
            source_url.encode("utf-8")
        ).hexdigest()

        # Register ingestion
        with get_connection(self.settings) as connection:

            run_repository = IngestionRunRepository(connection)

            run_id = run_repository.create_run(
                source="ESTAT",
                dataset_code=self.settings.eurostat_dataset,
                source_url=source_url,
                query_hash=query_hash,
                status="RUNNING"
            )

        logger.info("Ingestion registered: %s", run_id)

        try:

            # Extract
            logger.info("Extracting Eurostat data")

            result = self.extractor.extract(filters)
            raw_data = result.data

            source_updated = raw_data.get("updated")

            source_updated_at = (
                datetime.fromisoformat(source_updated)
                if source_updated else None
            )

            structure_version = (
                raw_data.get("extension", {})
                .get("datastructure", {})
                .get("version")
            )

            # Update ingestion metadata
            with get_connection(self.settings) as connection:

                run_repository = IngestionRunRepository(connection)

                run_repository.update_metadata(
                    run_id,
                    structure_version,
                    result.checksum,
                    source_updated_at,
                    result.retrieved_at
                )

            logger.info("Ingestion metadata updated")

            # Transform
            logger.info("Transforming data")

            countries = self.country_transformer.transform(raw_data)

            products = self.product_transformer.transform(raw_data)

            observations, rejected = self.trade_transformer.transform(
                raw_data,
                self.settings.eurostat_dataset
            )

            logger.info(
                "Transformed countries: %s, products: %s, observations: %s",
                len(countries),
                len(products),
                len(observations)
            )

            if rejected:
                logger.warning(
                    "Found %s invalid observations",
                    len(rejected)
                )

            if not observations:
                logger.warning("No valid trade observations found")

            all_rejected = bool(rejected) and not observations

            # Load
            logger.info("Loading data into PostgreSQL")

            with get_connection(self.settings) as connection:

                country_repository = CountryRepository(connection)
                product_repository = ProductRepository(connection)
                trade_repository = TradeObservationRepository(connection)
                quarantine_repository = QuarantineRepository(connection)
                run_repository = IngestionRunRepository(connection)

                # Save reference data
                country_repository.save_batch(countries)
                product_repository.save_batch(products)

                # Save valid observations
                inserted, updated = trade_repository.save_batch(
                    run_id,
                    observations
                )

                # Save rejected observations
                if rejected:
                    quarantine_repository.save_batch(
                        run_id,
                        rejected
                    )

                # Complete ingestion
                status = "FAILED" if all_rejected else "COMPLETED"

                run_repository.finish_run(
                    run_id,
                    status,
                    inserted,
                    updated
                )

        except Exception:

            logger.exception("Ingestion %s failed", run_id)

            try:

                with get_connection(self.settings) as connection:

                    run_repository = IngestionRunRepository(connection)

                    run_repository.finish_run(
                        run_id,
                        "FAILED",
                        0,
                        0
                    )

            except Exception:
                logger.exception(
                    "Could not update ingestion %s status",
                    run_id
                )

            raise

        # Report committed quarantine records
        if rejected:
            logger.warning(
                "Saved %s observations to quarantine",
                len(rejected)
            )

        if all_rejected:
            logger.error(
                "Ingestion %s failed: all observations were rejected",
                run_id
            )

            raise ValueError("All trade observations were rejected")

        logger.info(
            "Ingestion %s completed. Inserted: %s, Updated: %s, Rejected: %s",
            run_id,
            inserted,
            updated,
            len(rejected)
        )

        return run_id, inserted, updated