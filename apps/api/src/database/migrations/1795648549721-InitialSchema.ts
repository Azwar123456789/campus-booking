import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * First schema (ADR-004, ADR-006, ADR-007, ADR-015, ADR-016, ADR-021).
 *
 * Written by hand so every constraint is visible and explainable. The entities declare the same
 * constraints; `npm run migration:check -w @campus-booking/api` verifies that both agree.
 */
export class InitialSchema1795648549721 implements MigrationInterface {
  name = 'InitialSchema1795648549721';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Needed so a GiST index can combine "=" on a uuid with "&&" on a time range (ADR-016).
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS btree_gist`);

    await queryRunner.query(
      `CREATE TYPE "users_role_enum" AS ENUM ('admin', 'instructor', 'student')`,
    );
    await queryRunner.query(
      `CREATE TYPE "lessons_type_enum" AS ENUM ('driving', 'theory')`,
    );
    await queryRunner.query(
      `CREATE TYPE "lessons_status_enum" AS ENUM ('scheduled', 'completed', 'cancelled')`,
    );
    await queryRunner.query(
      `CREATE TYPE "bookings_status_enum" AS ENUM ('booked', 'cancelled', 'completed', 'no_show')`,
    );

    await queryRunner.query(`
      CREATE TABLE "users" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "email" varchar(254) NOT NULL,
        "password_hash" varchar(60) NOT NULL,
        "role" "users_role_enum" NOT NULL,
        "first_name" varchar(100) NOT NULL,
        "last_name" varchar(100) NOT NULL,
        "phone" varchar(20),
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_users" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_users_email" UNIQUE ("email"),
        CONSTRAINT "CHK_users_email_lowercase" CHECK ("email" = lower("email"))
      )`);

    await queryRunner.query(`
      CREATE TABLE "student_profiles" (
        "user_id" uuid NOT NULL,
        "license_category" varchar(5) NOT NULL DEFAULT 'B',
        "driving_lessons_goal" integer NOT NULL DEFAULT 0,
        "theory_lessons_goal" integer NOT NULL DEFAULT 0,
        "start_date" date,
        CONSTRAINT "PK_student_profiles" PRIMARY KEY ("user_id"),
        CONSTRAINT "FK_student_profiles_user" FOREIGN KEY ("user_id")
          REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION,
        CONSTRAINT "CHK_student_profiles_goals_non_negative"
          CHECK ("driving_lessons_goal" >= 0 AND "theory_lessons_goal" >= 0)
      )`);

    await queryRunner.query(`
      CREATE TABLE "lessons" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "type" "lessons_type_enum" NOT NULL,
        "instructor_id" uuid NOT NULL,
        "starts_at" TIMESTAMP WITH TIME ZONE NOT NULL,
        "ends_at" TIMESTAMP WITH TIME ZONE NOT NULL,
        "capacity" integer NOT NULL,
        "location" varchar(200),
        "status" "lessons_status_enum" NOT NULL DEFAULT 'scheduled',
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_lessons" PRIMARY KEY ("id"),
        CONSTRAINT "FK_lessons_instructor" FOREIGN KEY ("instructor_id")
          REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION,
        CONSTRAINT "CHK_lessons_ends_after_starts" CHECK ("ends_at" > "starts_at"),
        CONSTRAINT "CHK_lessons_capacity_positive" CHECK ("capacity" >= 1),
        CONSTRAINT "CHK_lessons_driving_capacity_one" CHECK ("type" <> 'driving' OR "capacity" = 1),
        -- An instructor can never have two overlapping lessons that are not cancelled.
        -- '[)' = start inclusive, end exclusive, so 09:00-10:00 and 10:00-11:00 do not overlap.
        CONSTRAINT "EXCL_lessons_instructor_no_overlap" EXCLUDE USING gist (
          "instructor_id" WITH =,
          tstzrange("starts_at", "ends_at", '[)') WITH &&
        ) WHERE ("status" <> 'cancelled')
      )`);
    await queryRunner.query(
      `CREATE INDEX "IDX_lessons_starts_at" ON "lessons" ("starts_at")`,
    );

    await queryRunner.query(`
      CREATE TABLE "bookings" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "lesson_id" uuid NOT NULL,
        "student_id" uuid NOT NULL,
        "status" "bookings_status_enum" NOT NULL DEFAULT 'booked',
        "booked_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "cancelled_at" TIMESTAMP WITH TIME ZONE,
        CONSTRAINT "PK_bookings" PRIMARY KEY ("id"),
        CONSTRAINT "FK_bookings_lesson" FOREIGN KEY ("lesson_id")
          REFERENCES "lessons"("id") ON DELETE RESTRICT ON UPDATE NO ACTION,
        CONSTRAINT "FK_bookings_student" FOREIGN KEY ("student_id")
          REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION,
        CONSTRAINT "CHK_bookings_cancelled_at_matches_status"
          CHECK (("status" = 'cancelled') = ("cancelled_at" IS NOT NULL))
      )`);
    // Partial unique index: only *active* bookings must be unique, so a student can rebook after cancelling.
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_bookings_active_lesson_student" ON "bookings" ("lesson_id", "student_id") WHERE "status" = 'booked'`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_bookings_student_id" ON "bookings" ("student_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_bookings_lesson_id" ON "bookings" ("lesson_id")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "bookings"`);
    await queryRunner.query(`DROP TABLE "lessons"`);
    await queryRunner.query(`DROP TABLE "student_profiles"`);
    await queryRunner.query(`DROP TABLE "users"`);
    await queryRunner.query(`DROP TYPE "bookings_status_enum"`);
    await queryRunner.query(`DROP TYPE "lessons_status_enum"`);
    await queryRunner.query(`DROP TYPE "lessons_type_enum"`);
    await queryRunner.query(`DROP TYPE "users_role_enum"`);
    // btree_gist is left installed: other objects may depend on it and it is harmless.
  }
}
