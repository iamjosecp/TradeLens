CREATE TABLE tradelens.country (
    id VARCHAR(20) PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    label TEXT NOT NULL
);

GRANT SELECT ON tradelens.country
TO tradelens_reader;

GRANT SELECT, INSERT, UPDATE ON tradelens.country
TO tradelens_writer;