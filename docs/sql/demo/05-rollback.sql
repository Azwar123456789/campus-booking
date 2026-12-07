-- "Biggest misconception: assuming rollback is always automatic" (TX s. 10–12).
-- In MySQL a failed statement is undone, but the transaction continues and COMMIT keeps the rest.
-- In PostgreSQL the whole transaction becomes "aborted" after an error.
BEGIN;
UPDATE lessons SET location = 'Demo' WHERE id = (SELECT id FROM lessons WHERE status = 'scheduled' LIMIT 1);
INSERT INTO not_a_real_table VALUES (1);           -- ERROR: relation does not exist
UPDATE lessons SET location = 'Demo 2' WHERE false; -- ERROR 25P02: current transaction is aborted
COMMIT;                                            -- Postgres answers ROLLBACK: nothing was saved
SELECT count(*) FROM lessons WHERE location = 'Demo';   -- 0
-- SAVEPOINT (savepoint.sql) lets you undo only part of a transaction:
BEGIN;
UPDATE lessons SET location = 'Demo' WHERE id = (SELECT id FROM lessons WHERE status = 'scheduled' LIMIT 1);
SAVEPOINT before_mistake;
INSERT INTO not_a_real_table VALUES (1);
ROLLBACK TO SAVEPOINT before_mistake;
COMMIT;                                            -- the first UPDATE is kept
UPDATE lessons SET location = NULL WHERE location = 'Demo';   -- clean up
-- In the API, TypeORM's transaction() does BEGIN … COMMIT and ROLLBACK on any exception.
