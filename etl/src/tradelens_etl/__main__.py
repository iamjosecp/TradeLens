from tradelens_etl.config import Settings
from tradelens_etl.database.connection import get_connection


def main()->None:
    settings = Settings()
    
    with get_connection(settings):
            print("Connected to PostgreSQL database")

if __name__ == "__main__":
    main()