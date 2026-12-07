import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Driving progress counts 45-minute lessons, not bookings (ADR-036).
 *
 * The goal (student_profiles.driving_lessons_goal) is a number of 45-minute lessons, as in the
 * official education ("17 lektioner på vej"). An ordinary driving booking is now 90 minutes, i.e. two
 * lessons, so counting bookings would show half the real progress. Only full 45-minute units count.
 * Theory is still counted per class attended. Same columns and types, so CREATE OR REPLACE is enough.
 */
const PROGRESS = (drivingCompleted: string) => `
  CREATE OR REPLACE VIEW "student_progress" AS
  SELECT u."id" AS "student_id",
         sp."driving_lessons_goal",
         sp."theory_lessons_goal",
         ${drivingCompleted} AS "driving_completed",
         count(*) FILTER (WHERE b."status" = 'completed' AND l."type" = 'theory')::int AS "theory_completed",
         count(*) FILTER (WHERE b."status" = 'no_show')::int AS "no_shows",
         count(*) FILTER (WHERE b."status" = 'booked' AND l."starts_at" > now())::int AS "upcoming"
    FROM "users" u
    JOIN "student_profiles" sp ON sp."user_id" = u."id"
    LEFT JOIN "bookings" b ON b."student_id" = u."id"
    LEFT JOIN "lessons" l ON l."id" = b."lesson_id"
   WHERE u."role" = 'student'
   GROUP BY u."id", sp."driving_lessons_goal", sp."theory_lessons_goal"`;

export class ProgressCountsLessons1796800000000 implements MigrationInterface {
  name = 'ProgressCountsLessons1796800000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      PROGRESS(`coalesce(sum(floor(extract(epoch FROM l."ends_at" - l."starts_at") / 2700))
                  FILTER (WHERE b."status" = 'completed' AND l."type" = 'driving'), 0)::int`),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      PROGRESS(
        `count(*) FILTER (WHERE b."status" = 'completed' AND l."type" = 'driving')::int`,
      ),
    );
  }
}
