-- PRODUCT
CREATE TABLE tradelens.product (
    id VARCHAR(20) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    description TEXT NOT NULL
);


-- INGESTION RUN
CREATE TABLE tradelens.ingestion_run (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    source VARCHAR(20) NOT NULL,
    dataset_code VARCHAR(20) NOT NULL,
    structure_version VARCHAR(20),
    source_url TEXT NOT NULL,
    query_hash VARCHAR(64) NOT NULL,
    checksum VARCHAR(64),
    source_updated_at TIMESTAMPTZ,
    retrieved_at TIMESTAMPTZ,
    status VARCHAR(20) NOT NULL,
    records_inserted INTEGER NOT NULL DEFAULT 0,
    records_updated INTEGER NOT NULL DEFAULT 0
);


-- TRADE OBSERVATION
CREATE TABLE tradelens.trade_observation (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    run_id BIGINT NOT NULL,
    reporter_id VARCHAR(20) NOT NULL,
    partner_id VARCHAR(20) NOT NULL,
    product_id VARCHAR(20) NOT NULL,
    dataset_code VARCHAR(20) NOT NULL,
    frequency VARCHAR(10) NOT NULL,
    flow VARCHAR(10) NOT NULL,
    indicator VARCHAR(50) NOT NULL,
    period DATE NOT NULL,
    value NUMERIC NOT NULL,
    flag VARCHAR(20),

    FOREIGN KEY (run_id)
        REFERENCES tradelens.ingestion_run(id),

    FOREIGN KEY (reporter_id)
        REFERENCES tradelens.country(id),

    FOREIGN KEY (partner_id)
        REFERENCES tradelens.country(id),

    FOREIGN KEY (product_id)
        REFERENCES tradelens.product(id),

    CONSTRAINT uk_trade_observation UNIQUE (
        dataset_code,
        frequency,
        reporter_id,
        partner_id,
        product_id,
        flow,
        indicator,
        period
    )
);


-- QUARANTINE
CREATE TABLE tradelens.quarantine (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    run_id BIGINT NOT NULL,
    reason TEXT NOT NULL,
    raw_ref TEXT,

    FOREIGN KEY (run_id)
        REFERENCES tradelens.ingestion_run(id)
);


-- READER PERMISSIONS
GRANT SELECT ON
    tradelens.product,
    tradelens.ingestion_run,
    tradelens.trade_observation,
    tradelens.quarantine
TO tradelens_reader;


-- WRITER PERMISSIONS
GRANT SELECT, INSERT, UPDATE ON
    tradelens.product,
    tradelens.ingestion_run,
    tradelens.trade_observation,
    tradelens.quarantine
TO tradelens_writer;