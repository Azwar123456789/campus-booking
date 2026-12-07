-- Overbooking (lost update) – why the booking transaction locks the lesson (ADR-007, TX s. 16–19).
-- Pick a future theory class and note how many seats are left:
SELECT l.id, l.capacity, count(b.*) FILTER (WHERE b.status = 'booked') AS taken
  FROM lessons l LEFT JOIN bookings b ON b.lesson_id = l.id
 WHERE l.type = 'theory' AND l.status = 'scheduled' AND l.starts_at > now()
 GROUP BY l.id ORDER BY l.starts_at LIMIT 1;
-- Copy the id into :lesson below (DataGrip asks for the value).

-- ===== A. WITHOUT a lock: both sessions see a free seat =====
-- Session 1 (1)
BEGIN;
SELECT count(*) FROM bookings WHERE lesson_id = :lesson AND status = 'booked';   -- e.g. 15 of 16
-- Session 2 (2)
BEGIN;
SELECT count(*) FROM bookings WHERE lesson_id = :lesson AND status = 'booked';   -- also 15: "one seat left"
-- Session 1 (3) and Session 2 (4): each books a student who is not on the class yet
INSERT INTO bookings (lesson_id, student_id)
SELECT :lesson, id FROM users WHERE role = 'student'
   AND id NOT IN (SELECT student_id FROM bookings WHERE lesson_id = :lesson) LIMIT 1;
COMMIT;
-- Result: 17 of 16 seats. Both decided from data that was stale when they wrote.
ROLLBACK; -- (if you are still in a transaction)

-- ===== B. WITH FOR UPDATE on the lesson (what BookingsService does) =====
-- Session 1 (1)
BEGIN;
SELECT id FROM lessons WHERE id = :lesson FOR UPDATE;
SELECT count(*) FROM bookings WHERE lesson_id = :lesson AND status = 'booked';
-- Session 2 (2)
BEGIN;
SELECT id FROM lessons WHERE id = :lesson FOR UPDATE;   -- WAITS here until Session 1 commits
-- Session 1 (3)
INSERT INTO bookings (lesson_id, student_id)
SELECT :lesson, id FROM users WHERE role = 'student'
   AND id NOT IN (SELECT student_id FROM bookings WHERE lesson_id = :lesson) LIMIT 1;
COMMIT;
-- Session 2 (4): the lock is granted; the count now sees Session 1's booking (READ COMMITTED: each
-- statement sees what was committed when it started), so the service would answer LESSON_FULL.
SELECT count(*) FROM bookings WHERE lesson_id = :lesson AND status = 'booked';
ROLLBACK;

-- Who waits for whom (run in a third console while Session 2 waits) – like performance_schema.data_locks in MySQL:
SELECT pid, wait_event_type, state, left(query, 60) AS query, pg_blocking_pids(pid) AS blocked_by
  FROM pg_stat_activity WHERE datname = current_database() AND state <> 'idle';
