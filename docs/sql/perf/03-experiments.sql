-- Index experiments from Performance_Optimization.pdf, on our own schema (docs/PERFORMANCE.md).
-- Run as the schema owner in campus_booking_perf. Every experiment runs inside BEGIN … ROLLBACK:
-- DDL is transactional in Postgres, so dropped or created indexes are restored automatically.
\pset pager off
SELECT id AS instructor FROM users WHERE email = 'perf.instructor7@example.com' \gset
SELECT id AS student FROM users WHERE email = 'perf.student42@example.com' \gset

\echo '### E1 Without IDX_lessons_starts_at (what the index buys us): full table scan'
BEGIN;
DROP INDEX "IDX_lessons_starts_at";
EXPLAIN (ANALYZE, BUFFERS)
SELECT id FROM lessons WHERE starts_at >= now() AND starts_at < now() + interval '14 days' AND status = 'scheduled'
 ORDER BY starts_at LIMIT 20;
ROLLBACK;
\echo '### E1b Same query with the index'
EXPLAIN (ANALYZE, BUFFERS)
SELECT id FROM lessons WHERE starts_at >= now() AND starts_at < now() + interval '14 days' AND status = 'scheduled'
 ORDER BY starts_at LIMIT 20;

\echo '### E2 Function on the indexed column (index ignored), PERF s. 24-26'
EXPLAIN (ANALYZE, BUFFERS)
SELECT count(*) FROM lessons WHERE date(starts_at AT TIME ZONE 'Europe/Copenhagen') = current_date + 1;
\echo '### E2b The column isolated as a range (index used)'
EXPLAIN (ANALYZE, BUFFERS)
SELECT count(*) FROM lessons
 WHERE starts_at >= (current_date + 1)::timestamp AT TIME ZONE 'Europe/Copenhagen'
   AND starts_at <  (current_date + 2)::timestamp AT TIME ZONE 'Europe/Copenhagen';

\echo '### E3 Low cardinality: an index on status alone is not used for the common value, PERF s. 49'
BEGIN;
CREATE INDEX idx_tmp_lessons_status ON lessons (status);
ANALYZE lessons;
EXPLAIN (ANALYZE, BUFFERS) SELECT count(*) FROM lessons WHERE status = 'completed';
EXPLAIN (ANALYZE, BUFFERS) SELECT count(*) FROM lessons WHERE status = 'cancelled';
ROLLBACK;

\echo '### E4 Instructor schedule over 92 days: starts_at index vs composite (instructor_id, starts_at), PERF s. 21-23'
EXPLAIN (ANALYZE, BUFFERS)
SELECT id, starts_at FROM lessons WHERE instructor_id = :'instructor'
   AND starts_at >= now() AND starts_at < now() + interval '92 days' ORDER BY starts_at LIMIT 100;
BEGIN;
CREATE INDEX idx_tmp_lessons_instructor_starts ON lessons (instructor_id, starts_at);
EXPLAIN (ANALYZE, BUFFERS)
SELECT id, starts_at FROM lessons WHERE instructor_id = :'instructor'
   AND starts_at >= now() AND starts_at < now() + interval '92 days' ORDER BY starts_at LIMIT 100;
\echo '### E4b Wrong column order (starts_at, instructor_id): range first, equality second'
DROP INDEX idx_tmp_lessons_instructor_starts;
CREATE INDEX idx_tmp_lessons_starts_instructor ON lessons (starts_at, instructor_id);
EXPLAIN (ANALYZE, BUFFERS)
SELECT id, starts_at FROM lessons WHERE instructor_id = :'instructor'
   AND starts_at >= now() AND starts_at < now() + interval '92 days' ORDER BY starts_at LIMIT 100;
ROLLBACK;

\echo '### E5 Partial index for active bookings (student_id) WHERE status = booked, PERF s. 51'
BEGIN;
CREATE INDEX idx_tmp_bookings_student_active ON bookings (student_id) WHERE status = 'booked';
ANALYZE bookings;
EXPLAIN (ANALYZE, BUFFERS)
SELECT count(*) FROM bookings b JOIN lessons l ON l.id = b.lesson_id
 WHERE b.student_id = :'student' AND b.status = 'booked' AND l.type = 'driving'
   AND l.status = 'scheduled' AND l.starts_at > now();
SELECT pg_size_pretty(pg_relation_size('idx_tmp_bookings_student_active')) AS partial_size,
       pg_size_pretty(pg_relation_size('"IDX_bookings_student_id"')) AS full_size;
ROLLBACK;

\echo '### E6 Q1 without count(*) OVER (): LIMIT can stop early'
EXPLAIN (ANALYZE, BUFFERS)
SELECT l.id, coalesce(bc.booked, 0) AS booked_count
  FROM lessons l
  LEFT JOIN LATERAL (SELECT count(*) AS booked FROM bookings b WHERE b.lesson_id = l.id AND b.status = 'booked') bc ON true
 WHERE l.starts_at >= now() AND l.starts_at < now() + interval '14 days' AND l.status = 'scheduled'
   AND coalesce(bc.booked, 0) < l.capacity
 ORDER BY l.starts_at, l.id LIMIT 20;

\echo '### E7 Q1 after VACUUM: index-only scan without heap fetches (visibility map)'
VACUUM (ANALYZE) bookings;
EXPLAIN (ANALYZE, BUFFERS)
SELECT l.id, coalesce(bc.booked, 0)::int AS booked_count, count(*) OVER ()::int AS total
  FROM lessons l
  LEFT JOIN LATERAL (SELECT count(*) AS booked FROM bookings b WHERE b.lesson_id = l.id AND b.status = 'booked') bc ON true
 WHERE l.starts_at >= now() AND l.starts_at < now() + interval '14 days' AND l.status = 'scheduled'
   AND coalesce(bc.booked, 0) < l.capacity
 ORDER BY l.starts_at, l.id LIMIT 20;

\echo '### E8 Index sizes and the cost of indexes on writes'
SELECT indexrelname AS index, pg_size_pretty(pg_relation_size(indexrelid)) AS size, idx_scan AS scans
  FROM pg_stat_user_indexes WHERE relname IN ('lessons', 'bookings') ORDER BY relname, indexrelname;
