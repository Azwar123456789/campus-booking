-- Performance data set (docs/PERFORMANCE.md). Run as the schema owner in a SEPARATE database
-- (campus_booking_perf), never in the demo database. Synthetic, generated with generate_series and a
-- fixed random seed, so every run builds the same data. The same model as the seed (ADR-035, ADR-036):
--   * driving lessons of 90 minutes, six possible starts per weekday at 08:00, 09:30, 11:00, 12:30,
--     14:00 and 15:30 Danish winter time (07:00–14:30 UTC), each opened with probability 0.7;
--   * gear per instructor: manual, automatic or both (every fourth / second as in the seed);
--   * one theory class per weekday 17–19 Danish time, capacity 16, 12 students;
--   * past lessons completed (2 % cancelled), future lessons scheduled;
--   * 80 % of the driving lessons booked; past bookings completed or no_show; 5 % extra cancelled bookings.
-- 76 instructors and 6,000 students over four years give about the same number of lessons as the
-- earlier 45-minute data set (334,080), so the results can be compared.
-- Instructors never overlap (starts 90 minutes apart, ranges '[)'), so EXCL_lessons_instructor_no_overlap holds.
-- Plain subqueries instead of temporary tables: the migrator login has no TEMP right (ADR-028).
SET synchronous_commit = off;
SET TIME ZONE 'UTC';  -- the slot times below are UTC, whatever the server's time zone
SELECT setseed(0.42);

INSERT INTO users (id, email, password_hash, role, first_name, last_name)
SELECT gen_random_uuid(), 'perf.instructor' || i || '@example.com', 'x', 'instructor', 'Lærer', 'Nr' || i
  FROM generate_series(1, 76) i;

INSERT INTO users (id, email, password_hash, role, first_name, last_name)
SELECT gen_random_uuid(), 'perf.student' || i || '@example.com', 'x', 'student', 'Elev', 'Nr' || i
  FROM generate_series(1, 6000) i;

INSERT INTO student_profiles (user_id, driving_lessons_goal, theory_lessons_goal)
SELECT id, 26, 29 FROM users WHERE role = 'student';

-- Driving: 90 minutes, six possible starts per weekday, 70 % of them opened.
INSERT INTO lessons (type, instructor_id, starts_at, ends_at, capacity, status, transmission)
SELECT 'driving', i.id, x.s, x.s + interval '90 minutes', 1,
       CASE WHEN x.s >= now() THEN 'scheduled'
            WHEN random() < 0.02 THEN 'cancelled'
            ELSE 'completed' END::lessons_status_enum,
       CASE i.n % 4 WHEN 1 THEN 'automatic' WHEN 2 THEN 'both' ELSE 'manual' END::lessons_transmission_enum
  FROM (SELECT id, row_number() OVER (ORDER BY email)::int AS n FROM users WHERE role = 'instructor') i
 CROSS JOIN (SELECT d FROM generate_series(date_trunc('day', now()) - interval '3 years',
                                   date_trunc('day', now()) + interval '1 year' - interval '1 day',
                                   interval '1 day') d
          WHERE extract(isodow FROM d) < 6) pd
 CROSS JOIN unnest(ARRAY[420, 510, 600, 690, 780, 870]) AS m(minute_of_day)
 CROSS JOIN LATERAL (SELECT pd.d + make_interval(mins => m.minute_of_day) AS s) x
 WHERE random() < 0.7;

-- Theory: one class per weekday 16:00–18:00 UTC, the instructor rotating. Starts after the last
-- driving lesson ends (14:30 + 90 min = 16:00), so the instructor does not overlap himself.
INSERT INTO lessons (type, instructor_id, starts_at, ends_at, capacity, status, location)
SELECT 'theory', i.id, pd.d + interval '16 hours', pd.d + interval '18 hours', 16,
       CASE WHEN pd.d + interval '16 hours' >= now() THEN 'scheduled' ELSE 'completed' END::lessons_status_enum,
       'Teorilokalet'
  FROM (SELECT d FROM generate_series(date_trunc('day', now()) - interval '3 years',
                                   date_trunc('day', now()) + interval '1 year' - interval '1 day',
                                   interval '1 day') d
          WHERE extract(isodow FROM d) < 6) pd
  JOIN (SELECT id, row_number() OVER (ORDER BY email)::int AS n FROM users WHERE role = 'instructor') i ON i.n = 1 + (floor(extract(epoch FROM pd.d) / 86400)::int % 76);

-- One student per driving lesson for 80 % of the lessons that were not cancelled.
INSERT INTO bookings (lesson_id, student_id, status, booked_at, transmission)
SELECT l.id, s.id,
       CASE WHEN l.status = 'scheduled' THEN 'booked'
            WHEN random() < 0.05 THEN 'no_show'
            ELSE 'completed' END::bookings_status_enum,
       least(l.starts_at - interval '3 days', now()),
       CASE WHEN l.transmission = 'both'
            THEN CASE WHEN random() < 0.5 THEN 'manual' ELSE 'automatic' END
            ELSE l.transmission::text END::bookings_transmission_enum
  FROM (SELECT id, starts_at, status, transmission, row_number() OVER (ORDER BY starts_at, id) AS rn
          FROM lessons WHERE type = 'driving' AND status <> 'cancelled') l
  JOIN (SELECT id, (row_number() OVER (ORDER BY id) - 1)::int AS n FROM users WHERE role = 'student') s ON s.n = (l.rn * 7919) % 6000
 WHERE random() < 0.8;

-- 5 % of the driving lessons also have a booking another student cancelled (history, not active).
INSERT INTO bookings (lesson_id, student_id, status, booked_at, cancelled_at, transmission)
SELECT l.id, s.id, 'cancelled',
       least(l.starts_at - interval '6 days', now()),
       least(l.starts_at - interval '2 days', now()),
       CASE WHEN l.transmission = 'both' THEN 'manual' ELSE l.transmission::text END::bookings_transmission_enum
  FROM (SELECT id, starts_at, transmission, row_number() OVER (ORDER BY starts_at, id) AS rn
          FROM lessons WHERE type = 'driving') l
  JOIN (SELECT id, (row_number() OVER (ORDER BY id) - 1)::int AS n FROM users WHERE role = 'student') s ON s.n = (l.rn * 104729 + 17) % 6000
 WHERE random() < 0.05;

-- Twelve students per theory class (k * 577 mod 6000 is different for k = 1..12).
INSERT INTO bookings (lesson_id, student_id, status, booked_at)
SELECT l.id, s.id,
       CASE WHEN l.status = 'scheduled' THEN 'booked'
            WHEN random() < 0.1 THEN 'no_show'
            ELSE 'completed' END::bookings_status_enum,
       least(l.starts_at - interval '7 days', now())
  FROM (SELECT id, starts_at, status, row_number() OVER (ORDER BY starts_at) AS rn
          FROM lessons WHERE type = 'theory') l
 CROSS JOIN generate_series(1, 12) k
  JOIN (SELECT id, (row_number() OVER (ORDER BY id) - 1)::int AS n FROM users WHERE role = 'student') s ON s.n = (l.rn * 31 + k * 577) % 6000;

ANALYZE users, student_profiles, lessons, bookings;
