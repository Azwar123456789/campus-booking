-- Index experiments from Performance_Optimization.pdf, on our own schema (docs/PERFORMANCE.md).
-- Run as the schema owner in campus_booking_perf. Every experiment that changes an index runs inside
-- BEGIN … ROLLBACK: DDL is transactional in Postgres, so the indexes are restored automatically.
-- Every EXPLAIN has its own "### <id>" line, so scripts/perf-analysis.sh can collect the times per query.
\pset pager off
SELECT id AS instructor FROM users WHERE email = 'perf.instructor7@example.com' \gset
SELECT id AS student FROM users WHERE email = 'perf.student42@example.com' \gset

\echo '### E1a Lessons in the next 14 days WITHOUT IDX_lessons_starts_at (PERF s. 15)'
BEGIN;
DROP INDEX "IDX_lessons_starts_at";
EXPLAIN (ANALYZE, BUFFERS)
SELECT id FROM lessons WHERE starts_at >= now() AND starts_at < now() + interval '14 days' AND status = 'scheduled'
 ORDER BY starts_at LIMIT 20;
ROLLBACK;
\echo '### E1b Same query WITH the index'
EXPLAIN (ANALYZE, BUFFERS)
SELECT id FROM lessons WHERE starts_at >= now() AND starts_at < now() + interval '14 days' AND status = 'scheduled'
 ORDER BY starts_at LIMIT 20;

\echo '### E2a Function on the indexed column: date(starts_at …) = … (index cannot be used), PERF s. 24-26'
EXPLAIN (ANALYZE, BUFFERS)
SELECT count(*) FROM lessons WHERE date(starts_at AT TIME ZONE 'Europe/Copenhagen') = current_date + 1;
\echo '### E2b The column isolated as a range (index used)'
EXPLAIN (ANALYZE, BUFFERS)
SELECT count(*) FROM lessons
 WHERE starts_at >= (current_date + 1)::timestamp AT TIME ZONE 'Europe/Copenhagen'
   AND starts_at <  (current_date + 2)::timestamp AT TIME ZONE 'Europe/Copenhagen';

\echo '### E3a Index on status alone, the common value completed (low cardinality), PERF s. 49'
BEGIN;
CREATE INDEX idx_tmp_lessons_status ON lessons (status);
ANALYZE lessons;
EXPLAIN (ANALYZE, BUFFERS) SELECT count(*) FROM lessons WHERE status = 'completed';
\echo '### E3b Same index, the rare value cancelled'
EXPLAIN (ANALYZE, BUFFERS) SELECT count(*) FROM lessons WHERE status = 'cancelled';
ROLLBACK;
ANALYZE lessons;

\echo '### E4a Instructor schedule over 92 days with the starts_at index only, PERF s. 21-23'
EXPLAIN (ANALYZE, BUFFERS)
SELECT id, starts_at FROM lessons WHERE instructor_id = :'instructor'
   AND starts_at >= now() AND starts_at < now() + interval '92 days' ORDER BY starts_at LIMIT 100;
BEGIN;
CREATE INDEX idx_tmp_lessons_instructor_starts ON lessons (instructor_id, starts_at);
\echo '### E4b Same query with a composite index (instructor_id, starts_at): what the planner chooses'
EXPLAIN (ANALYZE, BUFFERS)
SELECT id, starts_at FROM lessons WHERE instructor_id = :'instructor'
   AND starts_at >= now() AND starts_at < now() + interval '92 days' ORDER BY starts_at LIMIT 100;
\echo '### E4c Composite index forced (starts_at index dropped inside the transaction)'
DROP INDEX "IDX_lessons_starts_at";
EXPLAIN (ANALYZE, BUFFERS)
SELECT id, starts_at FROM lessons WHERE instructor_id = :'instructor'
   AND starts_at >= now() AND starts_at < now() + interval '92 days' ORDER BY starts_at LIMIT 100;
ROLLBACK;
BEGIN;
DROP INDEX "IDX_lessons_starts_at";
CREATE INDEX idx_tmp_lessons_starts_instructor ON lessons (starts_at, instructor_id);
\echo '### E4d Wrong column order (starts_at, instructor_id): range first, equality second'
EXPLAIN (ANALYZE, BUFFERS)
SELECT id, starts_at FROM lessons WHERE instructor_id = :'instructor'
   AND starts_at >= now() AND starts_at < now() + interval '92 days' ORDER BY starts_at LIMIT 100;
ROLLBACK;

\echo '### E5a Upcoming driving lessons per student with IDX_bookings_student_id (all statuses)'
EXPLAIN (ANALYZE, BUFFERS)
SELECT count(*) FROM bookings b JOIN lessons l ON l.id = b.lesson_id
 WHERE b.student_id = :'student' AND b.status = 'booked' AND l.type = 'driving'
   AND l.status = 'scheduled' AND l.starts_at > now();
BEGIN;
CREATE INDEX idx_tmp_bookings_student_active ON bookings (student_id) WHERE status = 'booked';
ANALYZE bookings;
\echo '### E5b Same query with a partial index (student_id) WHERE status = booked, PERF s. 51'
EXPLAIN (ANALYZE, BUFFERS)
SELECT count(*) FROM bookings b JOIN lessons l ON l.id = b.lesson_id
 WHERE b.student_id = :'student' AND b.status = 'booked' AND l.type = 'driving'
   AND l.status = 'scheduled' AND l.starts_at > now();
SELECT pg_size_pretty(pg_relation_size('idx_tmp_bookings_student_active')) AS partial_size,
       pg_size_pretty(pg_relation_size('"IDX_bookings_student_id"')) AS full_size;
ROLLBACK;
ANALYZE bookings;

\echo '### E6a Lesson list WITH a total: count(*) OVER () (the earlier API: page + total)'
EXPLAIN (ANALYZE, BUFFERS)
SELECT l.id, coalesce(bc.booked, 0)::int AS booked_count, count(*) OVER ()::int AS total
  FROM lessons l
  LEFT JOIN LATERAL (SELECT count(*) AS booked FROM bookings b WHERE b.lesson_id = l.id AND b.status = 'booked') bc ON true
 WHERE l.starts_at >= now() AND l.starts_at < now() + interval '14 days' AND l.status = 'scheduled'
   AND coalesce(bc.booked, 0) < l.capacity
 ORDER BY l.starts_at, l.id LIMIT 20;
\echo '### E6b Same list with LIMIT 20 + 1 and no total (the API now: hasMore, ADR-029)'
EXPLAIN (ANALYZE, BUFFERS)
SELECT l.id, coalesce(bc.booked, 0)::int AS booked_count
  FROM lessons l
  LEFT JOIN LATERAL (SELECT count(*) AS booked FROM bookings b WHERE b.lesson_id = l.id AND b.status = 'booked') bc ON true
 WHERE l.starts_at >= now() AND l.starts_at < now() + interval '14 days' AND l.status = 'scheduled'
   AND coalesce(bc.booked, 0) < l.capacity
 ORDER BY l.starts_at, l.id LIMIT 21;

\echo '### E8 Index sizes'
SELECT indexrelname AS index, pg_size_pretty(pg_relation_size(indexrelid)) AS size
  FROM pg_stat_user_indexes WHERE relname IN ('lessons', 'bookings') ORDER BY relname, indexrelname;
