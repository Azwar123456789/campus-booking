-- SERIALIZABLE in PostgreSQL = Serializable Snapshot Isolation (SSI): it does not make others WAIT
-- (as MySQL does, TX s. 23), it ABORTS one transaction with 40001, and the app must retry.
-- Write skew: two sessions each read the same set and write different rows based on it.
-- Example rule (checked by the application, not by a constraint): the sum of two students' goals must stay >= 40.
SELECT user_id FROM student_profiles ORDER BY user_id LIMIT 2;    -- copy into :a and :b
UPDATE student_profiles SET driving_lessons_goal = 20 WHERE user_id IN (:a, :b);

-- Session 1 (1)
BEGIN TRANSACTION ISOLATION LEVEL SERIALIZABLE;
SELECT sum(driving_lessons_goal) FROM student_profiles WHERE user_id IN (:a, :b);   -- 40: "I may lower one"
-- Session 2 (2)
BEGIN TRANSACTION ISOLATION LEVEL SERIALIZABLE;
SELECT sum(driving_lessons_goal) FROM student_profiles WHERE user_id IN (:a, :b);   -- 40: "I may lower one"
-- Session 1 (3)
UPDATE student_profiles SET driving_lessons_goal = 19 WHERE user_id = :a;
-- Session 2 (4)
UPDATE student_profiles SET driving_lessons_goal = 19 WHERE user_id = :b;
-- Session 1 (5)
COMMIT;   -- OK
-- Session 2 (6)
COMMIT;   -- ERROR 40001: could not serialize access due to read/write dependencies among transactions
-- Under READ COMMITTED both would commit and the sum would be 38: the rule is broken without any lock conflict.
-- Why the project does not use SERIALIZABLE (ADR-016): every write would need retry logic; explicit locks are
-- easier to reason about for the few places that need them.
