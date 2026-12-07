-- The application's own queries (docs/PERFORMANCE.md). Run in campus_booking_perf after 01-perf-data.sql.
-- Each query is shown with EXPLAIN (ANALYZE, BUFFERS): the plan the planner chose, actual time and pages read.
\pset pager off
SELECT id AS student FROM users WHERE email = 'perf.student42@example.com' \gset
SELECT id AS instructor FROM users WHERE email = 'perf.instructor7@example.com' \gset

\echo '### Q1 Lesson calendar for students: GET /api/lessons?onlyAvailable=true (LessonsService.list)'
EXPLAIN (ANALYZE, BUFFERS, COSTS)
SELECT l.id, l.type, l.status, l.starts_at, l.ends_at, l.capacity, l.location,
       l.instructor_id, u.first_name, u.last_name,
       coalesce(bc.booked, 0)::int AS booked_count
  FROM lessons l
  JOIN users u ON u.id = l.instructor_id
  LEFT JOIN LATERAL (SELECT count(*) AS booked FROM bookings b
                      WHERE b.lesson_id = l.id AND b.status = 'booked') bc ON true
 WHERE l.starts_at >= now() AND l.starts_at < now() + interval '14 days'
   AND l.status = 'scheduled' AND coalesce(bc.booked, 0) < l.capacity
 ORDER BY l.starts_at, l.id
 LIMIT 21 OFFSET 0;  -- page size + 1 tells whether there is a next page (hasMore)

\echo '### Q2 Instructor schedule: GET /api/lessons?instructorId=…'
EXPLAIN (ANALYZE, BUFFERS, COSTS)
SELECT l.id, l.starts_at, l.status FROM lessons l
 WHERE l.starts_at >= now() AND l.starts_at < now() + interval '14 days'
   AND l.instructor_id = :'instructor'
 ORDER BY l.starts_at, l.id LIMIT 20;

\echo '### Q3 Student overlap check inside the booking transaction (BookingsService.hasOverlappingBooking)'
EXPLAIN (ANALYZE, BUFFERS, COSTS)
SELECT 1 FROM bookings b JOIN lessons l ON l.id = b.lesson_id
 WHERE b.student_id = :'student' AND b.status = 'booked' AND l.status <> 'cancelled'
   AND tstzrange(l.starts_at, l.ends_at, '[)') && tstzrange(now() + interval '2 days', now() + interval '2 days 45 minutes', '[)')
 LIMIT 1;

\echo '### Q4 Upcoming driving lessons per student (BookingsService.countActiveDriving)'
EXPLAIN (ANALYZE, BUFFERS, COSTS)
SELECT count(*) FROM bookings b JOIN lessons l ON l.id = b.lesson_id
 WHERE b.student_id = :'student' AND b.status = 'booked' AND l.type = 'driving'
   AND l.status = 'scheduled' AND l.starts_at > now();

\echo '### Q5 Progress for one student (student_progress view)'
EXPLAIN (ANALYZE, BUFFERS, COSTS)
SELECT * FROM student_progress WHERE student_id = :'student';

\echo '### Q6 Participants of one lesson (LessonsService.participants)'
SELECT lesson_id AS lesson FROM bookings WHERE student_id = :'student' LIMIT 1 \gset
EXPLAIN (ANALYZE, BUFFERS, COSTS)
SELECT b.id, b.status, u.first_name FROM bookings b JOIN users u ON u.id = b.student_id
 WHERE b.lesson_id = :'lesson';
