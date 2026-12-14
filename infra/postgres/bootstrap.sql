
-- Create application roles

CREATE ROLE tradelens_reader
    WITH LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE;

CREATE ROLE tradelens_writer
    WITH LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE;

CREATE ROLE tradelens_migrator
    WITH LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE;

-- Create application schema

CREATE SCHEMA tradelens
    AUTHORIZATION tradelens_migrator;

-- Configure database privileges

REVOKE ALL PRIVILEGES ON DATABASE tradelens
FROM PUBLIC;

GRANT CONNECT ON DATABASE tradelens
TO tradelens_reader,
   tradelens_writer,
   tradelens_migrator;

-- Configure schema privileges

GRANT USAGE ON SCHEMA tradelens
TO tradelens_reader,
   tradelens_writer;
