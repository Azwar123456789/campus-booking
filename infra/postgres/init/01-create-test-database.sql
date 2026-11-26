-- Runs once, when the Postgres volume is created (docker-entrypoint-initdb.d).
-- A separate database for automated tests (ADR-019), owned by the same local user.
CREATE DATABASE campus_booking_test;
