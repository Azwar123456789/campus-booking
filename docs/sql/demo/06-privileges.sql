-- Least privilege (SEC s. 18–24, ADR-028). Connect in DataGrip as campus_app (DATABASE_USER in .env).
SELECT current_user, current_setting('lock_timeout') AS lock_timeout;
SELECT count(*) FROM bookings;                        -- allowed
DELETE FROM bookings;                                 -- ERROR 42501: permission denied for table bookings
DROP TABLE bookings;                                  -- ERROR 42501: must be owner of table bookings
CREATE TABLE hacked (id int);                         -- ERROR 42501: permission denied for schema public
COPY users TO PROGRAM 'id';                           -- ERROR 42501: only pg_execute_server_program may do this
-- Connect as campus_readonly:
UPDATE users SET first_name = 'x' WHERE false;        -- ERROR 25006: cannot execute UPDATE in a read-only transaction
-- Who may do what (psql: \dp and \du):
SELECT grantee, table_name, string_agg(privilege_type, ', ' ORDER BY privilege_type) AS privileges
  FROM information_schema.role_table_grants
 WHERE table_schema = 'public' AND grantee LIKE 'campus_%'
 GROUP BY grantee, table_name ORDER BY grantee, table_name;
