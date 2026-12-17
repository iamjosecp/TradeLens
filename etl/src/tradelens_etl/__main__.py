import argparse
import logging

from tradelens_etl.config import Settings
from tradelens_etl.pipeline import Pipeline


def main() -> None:
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s [%(levelname)s] %(name)s -%(message)s",
        datefmt="%Y-%m-%d %H:%M:%S"
    )

    logging.getLogger("httpx").setLevel(logging.WARNING)

    parser = argparse.ArgumentParser(
        description="TradeLens ETL Pipeline"
    )

    parser.add_argument("--frequency", default="M")
    parser.add_argument("--reporter", required=True)
    parser.add_argument("--partner", required=True)
    parser.add_argument("--product", required=True)
    parser.add_argument("--flow", required=True)
    parser.add_argument("--indicator", default="VALUE_IN_EUROS")
    parser.add_argument("--period", required=True)

    args = parser.parse_args()

    settings = Settings()
    pipeline = Pipeline(settings)

    filters = {
        "freq": args.frequency,
        "reporter": args.reporter,
        "partner": args.partner,
        "product": args.product,
        "flow": args.flow,
        "indicators": args.indicator,
        "time": args.period
    }

    pipeline.run(filters)
    
if __name__ == "__main__":
    main()