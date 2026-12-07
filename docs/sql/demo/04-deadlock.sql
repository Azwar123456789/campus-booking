-- Deadlock (TX s. 29–30) and the fixed lock order that prevents it (ADR-016).
SELECT u.id AS student, l.id AS lesson FROM users u, lessons l
 WHERE u.role = 'student' AND l.status = 'scheduled' LIMIT 1;   -- copy into :student and :lesson

-- ===== Reverse order: deadlock =====
-- Session 1 (1)
BEGIN; SELECT id FROM users WHERE id = :student FOR UPDATE;
-- Session 2 (2)
BEGIN; SELECT id FROM lessons WHERE id = :lesson FOR UPDATE;
-- Session 1 (3)
SELECT id FROM lessons WHERE id = :lesson FOR UPDATE;    -- waits for Session 2
-- Session 2 (4)
SELECT id FROM users WHERE id = :student FOR UPDATE;     -- would wait for Session 1: a cycle
-- After deadlock_timeout (1 s) Postgres detects the cycle and aborts one of them:
-- ERROR 40P01: deadlock detected. The other continues.
ROLLBACK; -- in both sessions

-- ===== Same order in both (student -> lesson, as in BookingsService): no deadlock =====
-- Session 1 (1)
BEGIN; SELECT id FROM users WHERE id = :student FOR UPDATE;
-- Session 2 (2)
BEGIN; SELECT id FROM users WHERE id = :student FOR UPDATE;   -- waits (no cycle possible)
-- Session 1 (3)
SELECT id FROM lessons WHERE id = :lesson FOR UPDATE; COMMIT;
-- Session 2 (4): continues by itself
SELECT id FROM lessons WHERE id = :lesson FOR UPDATE; COMMIT;
-- As campus_app the waits are capped by lock_timeout = 3s (ADR-028): ERROR 55P03 instead of hanging.
