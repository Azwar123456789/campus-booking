import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Gear type on driving lessons, a booking link per instructor and smiley evaluations (ADR-035).
 *
 * A slot offers manual, automatic or both (lessons.transmission); the booking records the gear type
 * the student drives in (bookings.transmission). A driving slot has capacity 1, so booking it in one
 * gear type also takes the time for the other.
 *
 * Evaluation areas are reference data, so the five areas the school uses today are inserted here and
 * exist in every environment. Their wording never changes once in use: a different area is a new row,
 * the old one is deactivated. A trigger enforces this for every login, so old evaluations keep their
 * meaning however the row is changed.
 */
export class TransmissionAndEvaluations1796700000000 implements MigrationInterface {
  name = 'TransmissionAndEvaluations1796700000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "lessons_transmission_enum" AS ENUM ('manual', 'automatic', 'both')`,
    );
    await queryRunner.query(
      `ALTER TABLE "lessons" ADD "transmission" "lessons_transmission_enum"`,
    );
    // Every existing driving lesson was taught in a manual car.
    await queryRunner.query(
      `UPDATE "lessons" SET "transmission" = 'manual' WHERE "type" = 'driving'`,
    );
    await queryRunner.query(`
      ALTER TABLE "lessons" ADD CONSTRAINT "CHK_lessons_transmission_driving_only"
        CHECK (("type" = 'driving') = ("transmission" IS NOT NULL))`);
    await queryRunner.query(
      `CREATE TYPE "bookings_transmission_enum" AS ENUM ('manual', 'automatic')`,
    );
    await queryRunner.query(
      `ALTER TABLE "bookings" ADD "transmission" "bookings_transmission_enum"`,
    );
    await queryRunner.query(`
      UPDATE "bookings" b SET "transmission" = 'manual'
        FROM "lessons" l WHERE l."id" = b."lesson_id" AND l."type" = 'driving'`);

    // "Book køretid" under an instructor on campuskoreskole.dk links to ?instructor=<booking_slug>.
    await queryRunner.query(
      `ALTER TABLE "users" ADD "booking_slug" varchar(50)`,
    );
    await queryRunner.query(
      `ALTER TABLE "users" ADD CONSTRAINT "UQ_users_booking_slug" UNIQUE ("booking_slug")`,
    );
    await queryRunner.query(`
      ALTER TABLE "users" ADD CONSTRAINT "CHK_users_booking_slug_format"
        CHECK ("booking_slug" IS NULL OR "booking_slug" ~ '^[a-z0-9]+(-[a-z0-9]+)*$')`);

    await queryRunner.query(`
      CREATE TABLE "evaluation_areas" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "code" varchar(40) NOT NULL,
        "name" varchar(100) NOT NULL,
        "sort_order" integer NOT NULL,
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_evaluation_areas" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_evaluation_areas_code" UNIQUE ("code"),
        CONSTRAINT "CHK_evaluation_areas_code_format" CHECK ("code" ~ '^[a-z][a-z0-9_]*$')
      )`);
    await queryRunner.query(`
      INSERT INTO "evaluation_areas" ("code", "name", "sort_order") VALUES
        ('vehicle_control', 'Betjening af bilen', 1),
        ('traffic_orientation', 'Orientering i trafikken', 2),
        ('positioning_manoeuvring', 'Placering og manøvrering', 3),
        ('speed_distance', 'Hastighed og afstand', 4),
        ('independence_safety', 'Selvstændighed og trafiksikkerhed', 5)`);
    // OR REPLACE: TypeORM's dropDatabase() (used by the e2e global setup) drops tables, views and
    // types but not functions, so a rebuilt test database still has the function from the last run.
    await queryRunner.query(`
      CREATE OR REPLACE FUNCTION "evaluation_areas_fixed_wording"() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        RAISE EXCEPTION 'evaluation area % cannot be renamed; create a new area and deactivate this one', OLD.code
          USING ERRCODE = 'check_violation';
      END $$`);
    await queryRunner.query(`
      CREATE TRIGGER "TRG_evaluation_areas_fixed_wording"
        BEFORE UPDATE OF "code", "name" ON "evaluation_areas"
        FOR EACH ROW
        WHEN (OLD."code" IS DISTINCT FROM NEW."code" OR OLD."name" IS DISTINCT FROM NEW."name")
        EXECUTE FUNCTION "evaluation_areas_fixed_wording"()`);

    // One evaluation per booking (the booking IS the student's participation in that lesson).
    await queryRunner.query(`
      CREATE TABLE "lesson_evaluations" (
        "booking_id" uuid NOT NULL,
        "evaluated_by" uuid NOT NULL,
        "comment" varchar(1000),
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_lesson_evaluations" PRIMARY KEY ("booking_id"),
        CONSTRAINT "FK_lesson_evaluations_booking" FOREIGN KEY ("booking_id")
          REFERENCES "bookings"("id") ON DELETE RESTRICT ON UPDATE NO ACTION,
        CONSTRAINT "FK_lesson_evaluations_evaluated_by" FOREIGN KEY ("evaluated_by")
          REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION
      )`);
    // One smiley (1 = kræver meget øvelse … 5 = meget selvstændig) per area per evaluation.
    await queryRunner.query(`
      CREATE TABLE "lesson_evaluation_scores" (
        "booking_id" uuid NOT NULL,
        "area_id" uuid NOT NULL,
        "score" smallint NOT NULL,
        CONSTRAINT "PK_lesson_evaluation_scores" PRIMARY KEY ("booking_id", "area_id"),
        CONSTRAINT "FK_lesson_evaluation_scores_evaluation" FOREIGN KEY ("booking_id")
          REFERENCES "lesson_evaluations"("booking_id") ON DELETE CASCADE ON UPDATE NO ACTION,
        CONSTRAINT "FK_lesson_evaluation_scores_area" FOREIGN KEY ("area_id")
          REFERENCES "evaluation_areas"("id") ON DELETE RESTRICT ON UPDATE NO ACTION,
        CONSTRAINT "CHK_lesson_evaluation_scores_range" CHECK ("score" BETWEEN 1 AND 5)
      )`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // IF EXISTS: also reverts the first, unreleased version of this migration (without the booking
    // gear column), which only ever ran in local development.
    await queryRunner.query(`DROP TABLE IF EXISTS "lesson_evaluation_scores"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "lesson_evaluations"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "evaluation_areas"`);
    await queryRunner.query(
      `DROP FUNCTION IF EXISTS "evaluation_areas_fixed_wording"()`,
    );
    await queryRunner.query(
      `ALTER TABLE "users" DROP CONSTRAINT IF EXISTS "CHK_users_booking_slug_format"`,
    );
    await queryRunner.query(
      `ALTER TABLE "users" DROP CONSTRAINT IF EXISTS "UQ_users_booking_slug"`,
    );
    await queryRunner.query(
      `ALTER TABLE "users" DROP COLUMN IF EXISTS "booking_slug"`,
    );
    await queryRunner.query(
      `ALTER TABLE "lessons" DROP CONSTRAINT IF EXISTS "CHK_lessons_transmission_driving_only"`,
    );
    await queryRunner.query(
      `ALTER TABLE "bookings" DROP COLUMN IF EXISTS "transmission"`,
    );
    await queryRunner.query(`DROP TYPE IF EXISTS "bookings_transmission_enum"`);
    await queryRunner.query(
      `ALTER TABLE "lessons" DROP COLUMN IF EXISTS "transmission"`,
    );
    await queryRunner.query(`DROP TYPE IF EXISTS "lessons_transmission_enum"`);
  }
}
