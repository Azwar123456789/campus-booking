-- Facts about the performance database (docs/PERFORMANCE.md): version, settings, row counts and sizes.
\pset pager off
SELECT version();
SELECT name, setting, unit FROM pg_settings
 WHERE name IN ('shared_buffers', 'work_mem', 'effective_cache_size', 'random_page_cost',
                'max_parallel_workers_per_gather', 'jit')
 ORDER BY name;
SELECT role, count(*) FROM users GROUP BY role ORDER BY role;
SELECT type, status, transmission, count(*) AS lessons,
       round(avg(extract(epoch FROM ends_at - starts_at) / 60)) AS avg_minutes
  FROM lessons GROUP BY type, status, transmission ORDER BY type, status, transmission;
SELECT status, count(*) AS bookings FROM bookings GROUP BY status ORDER BY status;
SELECT min(starts_at) AS first_lesson, max(starts_at) AS last_lesson FROM lessons;
SELECT count(*) AS scheduled_driving_next_14_days FROM lessons
 WHERE type = 'driving' AND status = 'scheduled' AND starts_at >= now() AND starts_at < now() + interval '14 days';
-- Exact counts (count(*)), not pg_stat_user_tables.n_live_tup, which is only an estimate after ANALYZE.
SELECT 'users' AS table_name, count(*) AS rows FROM users
UNION ALL SELECT 'student_profiles', count(*) FROM student_profiles
UNION ALL SELECT 'lessons', count(*) FROM lessons
UNION ALL SELECT 'bookings', count(*) FROM bookings;
SELECT type, min(ends_at - starts_at) AS shortest, max(ends_at - starts_at) AS longest
  FROM lessons GROUP BY type ORDER BY type;
SELECT relname AS table_name,
       pg_size_pretty(pg_table_size(relid)) AS table_size,
       pg_size_pretty(pg_indexes_size(relid)) AS index_size
  FROM pg_stat_user_tables WHERE relname IN ('users', 'student_profiles', 'lessons', 'bookings')
 ORDER BY relname;
SELECT pg_size_pretty(pg_database_size(current_database())) AS database_size;
