-- Isolation levels in PostgreSQL vs. MySQL (TX s. 20–26). Uses one student's driving goal.
SELECT user_id, driving_lessons_goal FROM student_profiles ORDER BY user_id LIMIT 1;  -- copy into :student

-- ===== Dirty read: READ UNCOMMITTED =====
-- Session 1 (1)
BEGIN; UPDATE student_profiles SET driving_lessons_goal = 99 WHERE user_id = :student;
-- Session 2 (2)
BEGIN TRANSACTION ISOLATION LEVEL READ UNCOMMITTED;
SELECT driving_lessons_goal FROM student_profiles WHERE user_id = :student;
-- PostgreSQL shows the OLD value: READ UNCOMMITTED behaves like READ COMMITTED. Dirty reads are
-- impossible in Postgres (MVCC: a reader sees only committed row versions). In MySQL you would see 99.
COMMIT;
-- Session 1 (3)
ROLLBACK;

-- ===== Non-repeatable read: READ COMMITTED (Postgres' default) =====
-- Session 1 (1)
BEGIN;  -- READ COMMITTED
SELECT driving_lessons_goal FROM student_profiles WHERE user_id = :student;   -- e.g. 20
-- Session 2 (2)
UPDATE student_profiles SET driving_lessons_goal = driving_lessons_goal + 1 WHERE user_id = :student; -- autocommit
-- Session 1 (3)
SELECT driving_lessons_goal FROM student_profiles WHERE user_id = :student;   -- 21: same query, new answer
COMMIT;

-- ===== REPEATABLE READ: one snapshot for the whole transaction =====
-- Session 1 (1)
BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ;
SELECT driving_lessons_goal FROM student_profiles WHERE user_id = :student;   -- 21
-- Session 2 (2)
UPDATE student_profiles SET driving_lessons_goal = driving_lessons_goal + 1 WHERE user_id = :student;
-- Session 1 (3)
SELECT driving_lessons_goal FROM student_profiles WHERE user_id = :student;   -- still 21
-- Phantom read: rows that start to match a query. Session 2 adds a lesson in the period...
-- Session 2 (4)
INSERT INTO lessons (type, instructor_id, starts_at, ends_at, capacity)
SELECT 'theory', id, '2031-01-06 16:00+00', '2031-01-06 18:00+00', 10 FROM users WHERE role = 'instructor' LIMIT 1;
-- Session 1 (5)
SELECT count(*) FROM lessons WHERE starts_at >= '2031-01-01' AND starts_at < '2031-02-01';
-- 0 rows: Postgres' REPEATABLE READ also prevents phantom reads (snapshot isolation).
-- In MySQL's REPEATABLE READ a locking read could still see the phantom (TX s. 22).
COMMIT;
-- Clean up (Session 2): DELETE FROM lessons WHERE starts_at = '2031-01-06 16:00+00';
-- Reset: UPDATE student_profiles SET driving_lessons_goal = 20 WHERE user_id = :student;
