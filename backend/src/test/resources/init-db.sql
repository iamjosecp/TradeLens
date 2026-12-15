CREATE SCHEMA IF NOT EXISTS tradelens;

CREATE ROLE tradelens_reader NOLOGIN;
CREATE ROLE tradelens_writer NOLOGIN;

GRANT USAGE ON SCHEMA tradelens TO tradelens_reader;
GRANT USAGE ON SCHEMA tradelens TO tradelens_writer;