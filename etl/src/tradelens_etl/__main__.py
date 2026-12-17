from tradelens_etl.config import Settings
from tradelens_etl.pipeline import Pipeline


def main() -> None:

    settings = Settings()
    pipeline = Pipeline(settings)

    filters = {
        "freq": "M",
        "reporter": "ES",
        "partner": "PE",
        "product": "0901",
        "flow": "1",
        "indicators": "VALUE_IN_EUROS",
        "time": "2026-01"
    }

    run_id, inserted, updated = pipeline.run(filters)

    print(f"Ingestion ID: {run_id}")
    print(f"Records inserted: {inserted}")
    print(f"Records updated: {updated}")


if __name__ == "__main__":
    main()