-- Performance data set (docs/PERFORMANCE.md). Run as the schema owner in a SEPARATE database
-- (campus_booking_perf), never in the demo database. Synthetic, generated with generate_series:
-- 40 instructors, 6,000 students, ~320,000 lessons over 4 years, ~260,000 bookings.
-- Instructors never overlap (one slot per hour per instructor), so EXCL_lessons_instructor_no_overlap holds.
SET synchronous_commit = off;

INSERT INTO users (id, email, password_hash, role, first_name, last_name)
SELECT gen_random_uuid(), 'perf.instructor' || i || '@example.com', 'x', 'instructor', 'Lærer', 'Nr' || i
  FROM generate_series(1, 40) i;

INSERT INTO users (id, email, password_hash, role, first_name, last_name)
SELECT gen_random_uuid(), 'perf.student' || i || '@example.com', 'x', 'student', 'Elev', 'Nr' || i
  FROM generate_series(1, 6000) i;

INSERT INTO student_profiles (user_id, driving_lessons_goal, theory_lessons_goal)
SELECT id, 20, 29 FROM users WHERE role = 'student';

-- 8 driving slots per weekday per instructor, from 3 years ago to 1 year ahead.
INSERT INTO lessons (type, instructor_id, starts_at, ends_at, capacity, status, transmission)
SELECT 'driving', i.id, s, s + interval '45 minutes', 1,
       CASE WHEN s < now() THEN 'completed'::lessons_status_enum ELSE 'scheduled'::lessons_status_enum END,
       'manual'
  FROM (SELECT id FROM users WHERE role = 'instructor') i
 CROSS JOIN generate_series(date_trunc('day', now()) - interval '3 years',
                            date_trunc('day', now()) + interval '1 year', interval '1 day') d
 CROSS JOIN generate_series(6, 14) h
 CROSS JOIN LATERAL (SELECT d + make_interval(hours => h) AS s) x
 WHERE extract(isodow FROM d) < 6 AND h <> 10;

-- One student per lesson for 80 % of the lessons.
INSERT INTO bookings (lesson_id, student_id, status, booked_at)
SELECT l.id, s.id,
       CASE WHEN l.starts_at < now() THEN 'completed'::bookings_status_enum ELSE 'booked'::bookings_status_enum END,
       l.starts_at - interval '3 days'
  FROM (SELECT id, starts_at, row_number() OVER (ORDER BY id) AS rn FROM lessons) l
  JOIN (SELECT id, row_number() OVER (ORDER BY id) - 1 AS n FROM users WHERE role = 'student') s
    ON s.n = (l.rn * 7919) % 6000
 WHERE random() < 0.8;

ANALYZE users, student_profiles, lessons, bookings;
