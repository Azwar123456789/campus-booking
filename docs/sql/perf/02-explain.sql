-- The application's own queries (docs/PERFORMANCE.md). Run in campus_booking_perf after 01-perf-data.sql.
-- Each query is shown with EXPLAIN (ANALYZE, BUFFERS): the plan the planner chose, actual time and pages read.
-- Every EXPLAIN has its own "### <id>" line, so scripts/perf-analysis.sh can collect the times per query.
\pset pager off
SELECT id AS student FROM users WHERE email = 'perf.student42@example.com' \gset
SELECT id AS instructor FROM users WHERE email = 'perf.instructor7@example.com' \gset

\echo '### Q1 Free lessons, all types, 14 days, page 1 (LessonsService.list, LIMIT 20 + 1)'
EXPLAIN (ANALYZE, BUFFERS, COSTS)
SELECT l.id, l.type, l.status, l.starts_at, l.ends_at, l.capacity, l.location,
       l.transmission, l.instructor_id, u.first_name, u.last_name,
       coalesce(bc.booked, 0)::int AS booked_count
  FROM lessons l
  JOIN users u ON u.id = l.instructor_id
  LEFT JOIN LATERAL (SELECT count(*) AS booked FROM bookings b
                      WHERE b.lesson_id = l.id AND b.status = 'booked') bc ON true
 WHERE l.starts_at >= now() AND l.starts_at < now() + interval '14 days'
   AND l.status = 'scheduled' AND coalesce(bc.booked, 0) < l.capacity
 ORDER BY l.starts_at, l.id
 LIMIT 21 OFFSET 0;  -- page size + 1 tells whether there is a next page (hasMore)

\echo '### Q1b Free driving lessons in manual gear, 14 days (the student app: type, transmission, LIMIT 100 + 1)'
EXPLAIN (ANALYZE, BUFFERS, COSTS)
SELECT l.id, l.type, l.status, l.starts_at, l.ends_at, l.capacity, l.location,
       l.transmission, l.instructor_id, u.first_name, u.last_name,
       coalesce(bc.booked, 0)::int AS booked_count
  FROM lessons l
  JOIN users u ON u.id = l.instructor_id
  LEFT JOIN LATERAL (SELECT count(*) AS booked FROM bookings b
                      WHERE b.lesson_id = l.id AND b.status = 'booked') bc ON true
 WHERE l.starts_at >= now() AND l.starts_at < now() + interval '14 days'
   AND l.status = 'scheduled' AND l.type = 'driving' AND l.transmission IN ('manual', 'both')
   AND coalesce(bc.booked, 0) < l.capacity
 ORDER BY l.starts_at, l.id
 LIMIT 101 OFFSET 0;

\echo '### Q2 Instructor schedule: GET /api/lessons?instructorId=…'
EXPLAIN (ANALYZE, BUFFERS, COSTS)
SELECT l.id, l.starts_at, l.status FROM lessons l
 WHERE l.starts_at >= now() AND l.starts_at < now() + interval '14 days'
   AND l.instructor_id = :'instructor'
 ORDER BY l.starts_at, l.id LIMIT 21;

\echo '### Q3 Student overlap check inside the booking transaction (BookingsService.hasOverlappingBooking)'
EXPLAIN (ANALYZE, BUFFERS, COSTS)
SELECT 1 FROM bookings b JOIN lessons l ON l.id = b.lesson_id
 WHERE b.student_id = :'student' AND b.status = 'booked' AND l.status <> 'cancelled'
   AND tstzrange(l.starts_at, l.ends_at, '[)') && tstzrange(now() + interval '2 days', now() + interval '2 days 90 minutes', '[)')
 LIMIT 1;

\echo '### Q4 Upcoming driving lessons per student (BookingsService.countActiveDriving)'
EXPLAIN (ANALYZE, BUFFERS, COSTS)
SELECT count(*) FROM bookings b JOIN lessons l ON l.id = b.lesson_id
 WHERE b.student_id = :'student' AND b.status = 'booked' AND l.type = 'driving'
   AND l.status = 'scheduled' AND l.starts_at > now();

\echo '### Q5 Progress for one student (student_progress view, 45-minute units)'
EXPLAIN (ANALYZE, BUFFERS, COSTS)
SELECT * FROM student_progress WHERE student_id = :'student';

\echo '### Q6 Participants of one lesson (LessonsService.participants)'
SELECT lesson_id AS lesson FROM bookings WHERE student_id = :'student' LIMIT 1 \gset
EXPLAIN (ANALYZE, BUFFERS, COSTS)
SELECT b.id, b.status, u.first_name FROM bookings b JOIN users u ON u.id = b.student_id
 WHERE b.lesson_id = :'lesson';

\echo '### Q7 Staff calendar, one instructor, 7 days, with participants (LessonsService.calendar, json_agg)'
EXPLAIN (ANALYZE, BUFFERS, COSTS)
SELECT l.id, l.starts_at, count(b.id) FILTER (WHERE b.status = 'booked')::int AS booked_count,
       coalesce(json_agg(json_build_object('bookingId', b.id, 'status', b.status, 'student',
                json_build_object('id', s.id, 'firstName', s.first_name, 'lastName', s.last_name))
                ORDER BY s.first_name, s.last_name) FILTER (WHERE b.id IS NOT NULL), '[]') AS participants
  FROM lessons l
  JOIN users u ON u.id = l.instructor_id
  LEFT JOIN bookings b ON b.lesson_id = l.id AND b.status <> 'cancelled'
  LEFT JOIN users s ON s.id = b.student_id
 WHERE l.starts_at >= date_trunc('week', now()) AND l.starts_at < date_trunc('week', now()) + interval '7 days'
   AND l.instructor_id = :'instructor'
 GROUP BY l.id, u.id
 ORDER BY l.starts_at, l.id
 LIMIT 1000;

\echo '### Q7b Staff calendar, all instructors, 7 days (admin)'
EXPLAIN (ANALYZE, BUFFERS, COSTS)
SELECT l.id, l.starts_at, count(b.id) FILTER (WHERE b.status = 'booked')::int AS booked_count,
       coalesce(json_agg(json_build_object('bookingId', b.id, 'status', b.status, 'student',
                json_build_object('id', s.id, 'firstName', s.first_name, 'lastName', s.last_name))
                ORDER BY s.first_name, s.last_name) FILTER (WHERE b.id IS NOT NULL), '[]') AS participants
  FROM lessons l
  JOIN users u ON u.id = l.instructor_id
  LEFT JOIN bookings b ON b.lesson_id = l.id AND b.status <> 'cancelled'
  LEFT JOIN users s ON s.id = b.student_id
 WHERE l.starts_at >= date_trunc('week', now()) AND l.starts_at < date_trunc('week', now()) + interval '7 days'
 GROUP BY l.id, u.id
 ORDER BY l.starts_at, l.id
 LIMIT 1000;
