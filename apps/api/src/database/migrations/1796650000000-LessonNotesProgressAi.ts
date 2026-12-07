import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Lesson notes, the student progress view and stored AI summaries (ADR-029, ADR-030).
 *
 * Expand-only change: one nullable column, one view and one new table. Existing rows and existing
 * code keep working, so it is safe to run while the old version of the API is still live.
 */
export class LessonNotesProgressAi1796650000000 implements MigrationInterface {
  name = 'LessonNotesProgressAi1796650000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // The instructor's feedback after a lesson. Only meaningful once the lesson has taken place.
    await queryRunner.query(
      `ALTER TABLE "bookings" ADD "instructor_note" varchar(1000)`,
    );
    await queryRunner.query(`
      ALTER TABLE "bookings" ADD CONSTRAINT "CHK_bookings_note_after_lesson"
        CHECK ("instructor_note" IS NULL OR "status" IN ('completed', 'no_show'))`);

    // Progress is derived, never stored (3NF, PLAN.md). The view keeps the aggregation in one place
    // and lets the read-only login and DataGrip use it without knowing the joins (Database Security: views).
    await queryRunner.query(`
      CREATE VIEW "student_progress" AS
      SELECT u."id" AS "student_id",
             sp."driving_lessons_goal",
             sp."theory_lessons_goal",
             count(*) FILTER (WHERE b."status" = 'completed' AND l."type" = 'driving')::int AS "driving_completed",
             count(*) FILTER (WHERE b."status" = 'completed' AND l."type" = 'theory')::int AS "theory_completed",
             count(*) FILTER (WHERE b."status" = 'no_show')::int AS "no_shows",
             count(*) FILTER (WHERE b."status" = 'booked' AND l."starts_at" > now())::int AS "upcoming"
        FROM "users" u
        JOIN "student_profiles" sp ON sp."user_id" = u."id"
        LEFT JOIN "bookings" b ON b."student_id" = u."id"
        LEFT JOIN "lessons" l ON l."id" = b."lesson_id"
       WHERE u."role" = 'student'
       GROUP BY u."id", sp."driving_lessons_goal", sp."theory_lessons_goal"`);

    // AI output is stored as part of the domain model, with where it came from (Introduction: AI + databases).
    await queryRunner.query(`
      CREATE TABLE "ai_student_summaries" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "student_id" uuid NOT NULL,
        "requested_by" uuid NOT NULL,
        "provider" varchar(20) NOT NULL,
        "model" varchar(100) NOT NULL,
        "summary" text NOT NULL,
        "source_lesson_count" integer NOT NULL,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_ai_student_summaries" PRIMARY KEY ("id"),
        CONSTRAINT "FK_ai_student_summaries_student" FOREIGN KEY ("student_id")
          REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION,
        CONSTRAINT "FK_ai_student_summaries_requested_by" FOREIGN KEY ("requested_by")
          REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION,
        CONSTRAINT "CHK_ai_student_summaries_summary_length"
          CHECK (char_length("summary") BETWEEN 1 AND 4000),
        CONSTRAINT "CHK_ai_student_summaries_source_count" CHECK ("source_lesson_count" >= 0)
      )`);
    // Newest summary per student: the B-tree is read backwards for ORDER BY created_at DESC.
    await queryRunner.query(
      `CREATE INDEX "IDX_ai_student_summaries_student_created" ON "ai_student_summaries" ("student_id", "created_at")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "ai_student_summaries"`);
    await queryRunner.query(`DROP VIEW "student_progress"`);
    await queryRunner.query(
      `ALTER TABLE "bookings" DROP CONSTRAINT "CHK_bookings_note_after_lesson"`,
    );
    await queryRunner.query(
      `ALTER TABLE "bookings" DROP COLUMN "instructor_note"`,
    );
  }
}
