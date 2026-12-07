import {
  BookingStatus,
  LessonStatus,
  LessonType,
  Role,
} from '@campus-booking/shared';
import * as bcrypt from 'bcrypt';
import { DataSource, EntityManager } from 'typeorm';
import { Booking } from '../bookings/entities/booking.entity';
import { validateEnv } from '../config/env.validation';
import { loadEnvFiles } from '../config/load-env';
import { Lesson } from '../lessons/entities/lesson.entity';
import { StudentProfile } from '../users/entities/student-profile.entity';
import { User } from '../users/entities/user.entity';
import { buildDataSourceOptions } from './database.options';

/**
 * Creates FICTIVE demo data (ADR-022). Never real students.
 *
 * Run manually with `npm run db:seed`. It refuses to run if any user exists, so it can never
 * overwrite or mix with existing data. All demo users share the password in SEED_DEMO_PASSWORD.
 * Emails use example.com, a domain reserved for documentation and examples.
 */

const BCRYPT_COST = 12;
const HOUR_MS = 60 * 60 * 1000;

/** A UTC timestamp `dayOffset` weekdays from today at hh:mm UTC (Copenhagen is UTC+1 in winter). */
function weekdayAt(dayOffset: number, hours: number, minutes = 0): Date {
  const date = new Date();
  date.setUTCHours(hours, minutes, 0, 0);
  const step = dayOffset >= 0 ? 1 : -1;
  let remaining = Math.abs(dayOffset);
  while (remaining > 0) {
    date.setUTCDate(date.getUTCDate() + step);
    const day = date.getUTCDay();
    if (day !== 0 && day !== 6) remaining--;
  }
  return date;
}

async function seed(manager: EntityManager, password: string): Promise<void> {
  const passwordHash = await bcrypt.hash(password, BCRYPT_COST);
  const users = manager.getRepository(User);

  const [admin, anna, bo] = await users.save(
    [
      {
        email: 'admin@example.com',
        role: Role.Admin,
        firstName: 'Ada',
        lastName: 'Admin',
      },
      {
        email: 'anna.kjaer@example.com',
        role: Role.Instructor,
        firstName: 'Anna',
        lastName: 'Kjær',
      },
      {
        email: 'bo.lund@example.com',
        role: Role.Instructor,
        firstName: 'Bo',
        lastName: 'Lund',
      },
    ].map((u) => users.create({ ...u, passwordHash })),
  );

  const students = await users.save(
    [
      ['emma.hansen@example.com', 'Emma', 'Hansen'],
      ['frederik.nielsen@example.com', 'Frederik', 'Nielsen'],
      ['ida.petersen@example.com', 'Ida', 'Petersen'],
      ['oliver.madsen@example.com', 'Oliver', 'Madsen'],
    ].map(([email, firstName, lastName]) =>
      users.create({
        email,
        firstName,
        lastName,
        role: Role.Student,
        passwordHash,
      }),
    ),
  );
  const [emma, frederik, ida] = students;

  await manager.getRepository(StudentProfile).save(
    students.map((s, i) => ({
      userId: s.id,
      licenseCategory: 'B',
      drivingLessonsGoal: 20,
      theoryLessonsGoal: 29,
      startDate: weekdayAt(-10 - i * 5, 0)
        .toISOString()
        .slice(0, 10),
    })),
  );

  const lessons = manager.getRepository(Lesson);
  const driving = (
    instructor: User,
    day: number,
    hour: number,
    status: LessonStatus = LessonStatus.Scheduled,
  ) => {
    const startsAt = weekdayAt(day, hour);
    return lessons.create({
      type: LessonType.Driving,
      instructorId: instructor.id,
      startsAt,
      endsAt: new Date(startsAt.getTime() + 0.75 * HOUR_MS),
      capacity: 1,
      location: 'Campus Køreskole, parkeringspladsen',
      status,
    });
  };
  const theory = (
    day: number,
    status: LessonStatus = LessonStatus.Scheduled,
  ) => {
    const startsAt = weekdayAt(day, 16);
    return lessons.create({
      type: LessonType.Theory,
      instructorId: anna.id,
      startsAt,
      endsAt: new Date(startsAt.getTime() + 2 * HOUR_MS),
      capacity: 20,
      location: 'Teorilokalet',
      status,
    });
  };

  // Past, completed lessons give the students some progress to show.
  const pastDriving = await lessons.save([
    driving(anna, -3, 7, LessonStatus.Completed),
    driving(anna, -2, 7, LessonStatus.Completed),
    driving(bo, -1, 8, LessonStatus.Completed),
  ]);
  const pastTheory = await lessons.save(theory(-2, LessonStatus.Completed));

  // Upcoming lessons for the next two weeks: 2 driving lessons per instructor per weekday + theory twice a week.
  const upcoming: Lesson[] = [];
  for (let day = 1; day <= 10; day++) {
    upcoming.push(
      driving(anna, day, 7),
      driving(anna, day, 9),
      driving(bo, day, 8),
      driving(bo, day, 12),
    );
    if (day % 3 === 0) upcoming.push(theory(day));
  }
  const futureLessons = await lessons.save(upcoming);
  const futureDriving = futureLessons.filter(
    (l) => l.type === LessonType.Driving,
  );
  const futureTheory = futureLessons.filter(
    (l) => l.type === LessonType.Theory,
  );

  const bookings = manager.getRepository(Booking);
  await bookings.save([
    // History
    bookings.create({
      lessonId: pastDriving[0].id,
      studentId: emma.id,
      status: BookingStatus.Completed,
    }),
    bookings.create({
      lessonId: pastDriving[1].id,
      studentId: emma.id,
      status: BookingStatus.Completed,
    }),
    bookings.create({
      lessonId: pastDriving[2].id,
      studentId: frederik.id,
      status: BookingStatus.Completed,
    }),
    bookings.create({
      lessonId: pastTheory.id,
      studentId: emma.id,
      status: BookingStatus.Completed,
    }),
    bookings.create({
      lessonId: pastTheory.id,
      studentId: frederik.id,
      status: BookingStatus.NoShow,
    }),
    // Upcoming
    bookings.create({ lessonId: futureDriving[0].id, studentId: emma.id }),
    bookings.create({ lessonId: futureDriving[2].id, studentId: frederik.id }),
    bookings.create({ lessonId: futureTheory[0].id, studentId: emma.id }),
    bookings.create({ lessonId: futureTheory[0].id, studentId: ida.id }),
    // A cancelled booking, to show that cancelling keeps the row
    bookings.create({
      lessonId: futureDriving[4].id,
      studentId: ida.id,
      status: BookingStatus.Cancelled,
      cancelledAt: new Date(),
    }),
  ]);

  console.log(
    `Seeded 1 admin (${admin.email}), 2 instructors, ${students.length} students, ` +
      `${pastDriving.length + 1 + futureLessons.length} lessons and 10 bookings.`,
  );
}

async function main(): Promise<void> {
  loadEnvFiles();
  const env = validateEnv(process.env);
  if (!env.SEED_DEMO_PASSWORD) {
    throw new Error('SEED_DEMO_PASSWORD must be set to seed demo users.');
  }
  const password = env.SEED_DEMO_PASSWORD;
  const dataSource = new DataSource(buildDataSourceOptions(env, 'migrator'));
  await dataSource.initialize();
  try {
    if ((await dataSource.getRepository(User).count()) > 0) {
      console.log(
        'Database already contains users – seed skipped (nothing was changed).',
      );
      return;
    }
    // One transaction: either all demo data is created or none of it.
    await dataSource.transaction((manager) => seed(manager, password));
  } finally {
    await dataSource.destroy();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
