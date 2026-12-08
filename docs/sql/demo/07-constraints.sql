-- 07 – Constraints, der afviser ugyldige data (DATABASE.md, ADR-007, ADR-016, ADR-035)
-- Kør i DataGrip som campus_migrator mod den LOKALE database. Alt sker i én transaktion, der rulles tilbage til sidst,
-- så demodata er uændrede. Hver sætning har sit eget SAVEPOINT: en fejl afbryder ellers hele transaktionen (se 05).

BEGIN;

-- 1. Sluttid før starttid → CHK_lessons_ends_after_starts (23514)
SAVEPOINT s1;
INSERT INTO lessons (type, instructor_id, starts_at, ends_at, capacity, transmission)
SELECT 'driving', id, '2031-01-06 10:00+01', '2031-01-06 09:00+01', 1, 'manual' FROM users WHERE email = 'anna.kjaer@example.com';
ROLLBACK TO s1;

-- 2. En køretime med to pladser → CHK_lessons_driving_capacity_one (23514)
SAVEPOINT s2;
INSERT INTO lessons (type, instructor_id, starts_at, ends_at, capacity, transmission)
SELECT 'driving', id, '2031-01-06 08:00+01', '2031-01-06 09:30+01', 2, 'manual' FROM users WHERE email = 'anna.kjaer@example.com';
ROLLBACK TO s2;

-- 3. Gear på et teorihold → CHK_lessons_transmission_driving_only (23514)
SAVEPOINT s3;
INSERT INTO lessons (type, instructor_id, starts_at, ends_at, capacity, transmission)
SELECT 'theory', id, '2031-01-06 17:00+01', '2031-01-06 19:00+01', 16, 'manual' FROM users WHERE email = 'anna.kjaer@example.com';
ROLLBACK TO s3;

-- 4. Dobbeltbooking af kørelæreren: to overlappende tider → EXCL_lessons_instructor_no_overlap (23P01)
SAVEPOINT s4;
INSERT INTO lessons (type, instructor_id, starts_at, ends_at, capacity, transmission)
SELECT 'driving', id, '2031-01-06 08:00+01', '2031-01-06 09:30+01', 1, 'manual' FROM users WHERE email = 'anna.kjaer@example.com';
INSERT INTO lessons (type, instructor_id, starts_at, ends_at, capacity, transmission)
SELECT 'driving', id, '2031-01-06 09:00+01', '2031-01-06 10:30+01', 1, 'manual' FROM users WHERE email = 'anna.kjaer@example.com';
ROLLBACK TO s4;

-- 5. Samme elev booker samme lektion to gange → UQ_bookings_active_lesson_student (partial unique index, 23505)
SAVEPOINT s5;
WITH l AS (
  INSERT INTO lessons (type, instructor_id, starts_at, ends_at, capacity)
  SELECT 'theory', id, '2031-01-07 17:00+01', '2031-01-07 19:00+01', 16 FROM users WHERE email = 'anna.kjaer@example.com'
  RETURNING id
)
INSERT INTO bookings (lesson_id, student_id)
SELECT l.id, u.id FROM l, users u, generate_series(1, 2) WHERE u.email = 'emma.hansen@example.com';
ROLLBACK TO s5;

-- 6. Smiley uden for skalaen → CHK_lesson_evaluation_scores_range (23514)
SAVEPOINT s6;
UPDATE lesson_evaluation_scores SET score = 6
 WHERE booking_id = (SELECT booking_id FROM lesson_evaluation_scores LIMIT 1);
ROLLBACK TO s6;

-- 7. Omdøbning af et vurderingsområde → trigger TRG_evaluation_areas_fixed_wording (23514)
SAVEPOINT s7;
UPDATE evaluation_areas SET name = 'Noget andet' WHERE code = 'vehicle_control';
ROLLBACK TO s7;

-- 8. Sletning af en bruger med bookinger → FK … ON DELETE RESTRICT (23503)
SAVEPOINT s8;
DELETE FROM users WHERE email = 'emma.hansen@example.com';
ROLLBACK TO s8;

ROLLBACK;  -- intet er ændret
