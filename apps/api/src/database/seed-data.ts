/**
 * Generates realistic, synthetic demo data for a driving school (ADR-031). Never real people.
 *
 * Deterministic: the same `now` gives the same rows (a seeded PRNG, also for the UUIDs), so the demo
 * and the documentation stay stable. The rows respect every constraint and every booking rule,
 * because the seed writes directly to the tables and bypasses the services:
 * no overlapping lessons per instructor, no overlapping bookings per student, capacity, at most three
 * upcoming driving lessons per student, notes only after the lesson.
 *
 * Pure TypeScript without runtime imports, so it can be run and checked on its own.
 */

type Role = 'admin' | 'instructor' | 'student';
type LessonType = 'driving' | 'theory';
type LessonStatus = 'scheduled' | 'completed' | 'cancelled';
type BookingStatus = 'booked' | 'cancelled' | 'completed' | 'no_show';

export interface SeedUser {
  id: string;
  email: string;
  role: Role;
  firstName: string;
  lastName: string;
  phone: string | null;
  isActive: boolean;
  bookingSlug: string | null;
}
export interface SeedProfile {
  userId: string;
  licenseCategory: string;
  drivingLessonsGoal: number;
  theoryLessonsGoal: number;
  startDate: string;
}
export interface SeedLesson {
  id: string;
  type: LessonType;
  instructorId: string;
  startsAt: Date;
  endsAt: Date;
  capacity: number;
  location: string;
  status: LessonStatus;
  transmission: 'manual' | 'automatic' | 'both' | null;
}
export interface SeedBooking {
  id: string;
  lessonId: string;
  studentId: string;
  status: BookingStatus;
  bookedAt: Date;
  cancelledAt: Date | null;
  instructorNote: string | null;
  transmission: 'manual' | 'automatic' | null;
}
export interface SeedSummary {
  id: string;
  studentId: string;
  requestedBy: string;
  provider: string;
  model: string;
  summary: string;
  sourceLessonCount: number;
  createdAt: Date;
}
/** Scores refer to evaluation areas by code; the areas themselves come from the migration. */
export interface SeedEvaluation {
  bookingId: string;
  evaluatedBy: string;
  comment: string | null;
  createdAt: Date;
  scores: { areaCode: string; score: number }[];
}
export const EVALUATION_AREA_CODES = [
  'vehicle_control',
  'traffic_orientation',
  'positioning_manoeuvring',
  'speed_distance',
  'independence_safety',
] as const;
export interface SeedData {
  users: SeedUser[];
  profiles: SeedProfile[];
  lessons: SeedLesson[];
  bookings: SeedBooking[];
  summaries: SeedSummary[];
  evaluations: SeedEvaluation[];
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const FIRST_NAMES = [
  'Emma',
  'Frederik',
  'Ida',
  'Oliver',
  'Freja',
  'William',
  'Alma',
  'Noah',
  'Clara',
  'Lucas',
  'Agnes',
  'Victor',
  'Ella',
  'Oscar',
  'Karla',
  'Carl',
  'Sofia',
  'Alfred',
  'Laura',
  'Aksel',
  'Josefine',
  'Malthe',
  'Ellen',
  'Elias',
  'Asta',
  'Magnus',
  'Liva',
  'Valdemar',
  'Nora',
  'Emil',
  'Mathilde',
  'Johan',
  'Olivia',
  'August',
  'Anna',
  'Felix',
  'Lærke',
  'Anton',
  'Esther',
  'Bertram',
];
const LAST_NAMES = [
  'Hansen',
  'Nielsen',
  'Petersen',
  'Madsen',
  'Jensen',
  'Andersen',
  'Pedersen',
  'Larsen',
  'Sørensen',
  'Rasmussen',
  'Jørgensen',
  'Kristensen',
  'Olsen',
  'Thomsen',
  'Christiansen',
  'Poulsen',
  'Johansen',
  'Møller',
  'Mortensen',
  'Knudsen',
  'Jakobsen',
  'Mikkelsen',
  'Holm',
  'Lund',
  'Kjær',
  'Frandsen',
  'Bach',
  'Dahl',
  'Vestergaard',
  'Lauridsen',
];
const DRIVING_NOTES = [
  'Gode spejlkig og sikker igangsætning. Næste gang: rundkørsler.',
  'Usikker i højresvingsulykke-situationer. Øv skulderkig mod cykelsti.',
  'Rundkørsel og vognbaneskift sikkert. Klar til landevejskørsel.',
  'Holder for lav fart på 80-vej. Øv fremsyn og fartvalg.',
  'Baglæns parkering kræver mere øvelse. Holdt god afstand til forankørende.',
  'Vigepligt i kryds forstået. Glemmer stadig blink ved udkørsel fra rundkørsel.',
  'Motorvejskørsel: sikker flettning og god afstandsbedømmelse.',
  'Bykørsel i Køge centrum gik roligt. Øv placering før venstresving.',
  'Mørkekørsel: god brug af nærlys og fjernlys. Skal reagere hurtigere på fodgængere.',
  'Bakning om hjørne og vending lykkedes. Klar til prøvelignende tur.',
  'Nervøs i tæt trafik, men laver ingen fejl. Ros for rolig kørsel.',
  'Glatbane-forberedelse: forstår bremselængde. Øv nødbremsning.',
];
const THEORY_NOTES = [
  'Aktiv i timen. Har styr på vigepligtsreglerne.',
  'Skal læse op på færdselstavler før næste prøveteori.',
];
const LOCATIONS = [
  'Campus Køreskole, Køge Torv',
  'Køge Station, kiss & ride',
  'Ølby Station',
  'Herfølge, ved Netto',
];

/** mulberry32: small, fast, seedable PRNG. */
function prng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function ascii(s: string): string {
  return s
    .toLowerCase()
    .replace(/æ/g, 'ae')
    .replace(/ø/g, 'oe')
    .replace(/å/g, 'aa')
    .replace(/[^a-z]/g, '');
}

export function generateSeedData(
  now: Date,
  counts = { instructors: 12, students: 150, pastDays: 42, futureDays: 21 },
): SeedData {
  const rand = prng(20261207);
  const int = (min: number, max: number) =>
    min + Math.floor(rand() * (max - min + 1));
  const pick = <T>(list: readonly T[]): T =>
    list[Math.floor(rand() * list.length)];
  const chance = (p: number) => rand() < p;
  const uuid = (): string => {
    const hex = Array.from({ length: 32 }, () =>
      Math.floor(rand() * 16).toString(16),
    );
    hex[12] = '4';
    hex[16] = ((parseInt(hex[16], 16) & 0x3) | 0x8).toString(16);
    const h = hex.join('');
    return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
  };

  const users: SeedUser[] = [];
  const emails = new Set<string>();
  const addUser = (
    role: Role,
    firstName: string,
    lastName: string,
    email?: string,
  ) => {
    let address = email ?? `${ascii(firstName)}.${ascii(lastName)}@example.com`;
    for (let n = 2; emails.has(address); n++) {
      address = `${ascii(firstName)}.${ascii(lastName)}${n}@example.com`;
    }
    emails.add(address);
    const user: SeedUser = {
      id: uuid(),
      email: address,
      role,
      firstName,
      lastName,
      // Danish numbers starting with 2000 are not used for real subscribers in this demo.
      phone:
        role === 'admin'
          ? null
          : `+45 2000${String(users.length).padStart(4, '0')}`,
      isActive: true,
      bookingSlug: null,
    };
    users.push(user);
    return user;
  };

  // Fixed demo users first, so docs/DATABASE.md stays valid.
  addUser('admin', 'Ada', 'Admin', 'admin@example.com');
  addUser('admin', 'Karen', 'Kontor', 'kontor@example.com');
  const instructors = [
    addUser('instructor', 'Anna', 'Kjær'),
    addUser('instructor', 'Bo', 'Lund'),
  ];
  while (instructors.length < counts.instructors) {
    instructors.push(
      addUser('instructor', pick(FIRST_NAMES), pick(LAST_NAMES)),
    );
  }
  // The website's "Book køretid" link per instructor (ADR-035). Derived, no random numbers used, so
  // every other generated row is the same as before this field existed.
  const slugs = new Set<string>();
  for (const i of instructors) {
    let slug = `${ascii(i.firstName)}-${ascii(i.lastName)}`;
    for (let n = 2; slugs.has(slug); n++)
      slug = `${ascii(i.firstName)}-${ascii(i.lastName)}-${n}`;
    slugs.add(slug);
    i.bookingSlug = slug;
  }
  const students = [
    addUser('student', 'Emma', 'Hansen'),
    addUser('student', 'Frederik', 'Nielsen'),
    addUser('student', 'Ida', 'Petersen'),
    addUser('student', 'Oliver', 'Madsen'),
  ];
  while (students.length < counts.students) {
    const s = addUser('student', pick(FIRST_NAMES), pick(LAST_NAMES));
    s.isActive = !chance(0.03); // a few students have stopped
    students.push(s);
  }

  const today = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  );
  const profiles: SeedProfile[] = students.map((s) => {
    const start = new Date(today.getTime() - int(14, 180) * DAY);
    return {
      userId: s.id,
      licenseCategory: chance(0.06) ? 'BE' : 'B',
      drivingLessonsGoal: int(18, 26),
      theoryLessonsGoal: 29,
      startDate: start.toISOString().slice(0, 10),
    };
  });
  const startOf = new Map(
    profiles.map((p) => [p.userId, new Date(`${p.startDate}T00:00:00Z`)]),
  );

  // Lessons: weekdays, driving 90 min (see below), theory 17–19 local.
  const lessons: SeedLesson[] = [];
  for (let d = -counts.pastDays; d <= counts.futureDays; d++) {
    const day = new Date(today.getTime() + d * DAY);
    const weekday = day.getUTCDay();
    if (weekday === 0 || weekday === 6) continue;
    for (const [i, instructor] of instructors.entries()) {
      if ((i + d) % 5 === 0) continue; // each instructor has one day off a week
      // Ordinary driving is 90 minutes (two 45-minute lessons). Start times 08:00–15:30 Danish winter
      // time (09:00–16:30 in summer), inside the hours students may book themselves (ADR-035, ADR-036).
      const slots = [7, 8.5, 10, 11.5, 13, 14.5].filter(() => chance(0.7));
      for (const h of slots) {
        const startsAt = new Date(day.getTime() + h * HOUR);
        lessons.push({
          id: uuid(),
          type: 'driving',
          instructorId: instructor.id,
          startsAt,
          endsAt: new Date(startsAt.getTime() + 90 * MINUTE),
          capacity: 1,
          location: pick(LOCATIONS),
          status: 'scheduled',
          // Every fourth instructor has an automatic car (Bo Lund is the first), and one in four
          // has both cars (ADR-035). No random numbers, so the rest of the data is unchanged.
          transmission:
            i % 4 === 1 ? 'automatic' : i % 4 === 2 ? 'both' : 'manual',
        });
      }
    }
    if (weekday >= 1 && weekday <= 4) {
      const startsAt = new Date(day.getTime() + 16 * HOUR);
      lessons.push({
        id: uuid(),
        type: 'theory',
        instructorId: instructors[weekday % 2].id, // Anna and Bo take turns
        startsAt,
        endsAt: new Date(startsAt.getTime() + 2 * HOUR),
        capacity: 16,
        location: 'Teorilokalet, Campus Køreskole',
        status: 'scheduled',
        transmission: null,
      });
    }
  }
  lessons.sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());

  // Bookings, in time order, respecting the same rules as BookingsService.
  const bookings: SeedBooking[] = [];
  const busy = new Map<string, [number, number][]>();
  const upcomingDriving = new Map<string, number>();
  const completedDriving = new Map<string, number>();
  const activeStudents = students.filter((s) => s.isActive);
  const isFree = (studentId: string, l: SeedLesson) =>
    !(busy.get(studentId) ?? []).some(
      ([s, e]) => s < l.endsAt.getTime() && l.startsAt.getTime() < e,
    );

  for (const lesson of lessons) {
    const past = lesson.endsAt.getTime() <= now.getTime();
    const started = lesson.startsAt.getTime() <= now.getTime();
    const daysAhead = (lesson.startsAt.getTime() - now.getTime()) / DAY;
    const wanted =
      lesson.type === 'theory'
        ? past
          ? int(8, 16)
          : int(3, Math.max(4, 14 - Math.floor(daysAhead / 2)))
        : (past ? chance(0.82) : chance(Math.max(0.25, 0.8 - daysAhead * 0.03)))
          ? 1
          : 0;

    const chosen: string[] = [];
    for (
      let attempt = 0;
      chosen.length < wanted && attempt < wanted * 15;
      attempt++
    ) {
      const s = pick(activeStudents);
      if (chosen.includes(s.id)) continue;
      if ((startOf.get(s.id) ?? today).getTime() > lesson.startsAt.getTime())
        continue;
      if (!isFree(s.id, lesson)) continue;
      if (
        lesson.type === 'driving' &&
        !started &&
        (upcomingDriving.get(s.id) ?? 0) >= 3
      )
        continue;
      chosen.push(s.id);
    }

    // Some students cancel in time, freeing the seat (the row stays, ADR-015).
    if (chance(0.06)) {
      const s = pick(activeStudents);
      if (!chosen.includes(s.id)) {
        const cancelledAt = new Date(
          lesson.startsAt.getTime() - int(26, 96) * HOUR,
        );
        if (cancelledAt.getTime() < now.getTime()) {
          bookings.push({
            id: uuid(),
            lessonId: lesson.id,
            studentId: s.id,
            status: 'cancelled',
            bookedAt: new Date(cancelledAt.getTime() - int(1, 7) * DAY),
            cancelledAt,
            instructorNote: null,
            transmission: null,
          });
        }
      }
    }

    // A few future lessons are cancelled by the school; their bookings are cancelled with them.
    const cancelledBySchool = !started && chance(0.015);
    if (past) lesson.status = chosen.length > 0 ? 'completed' : 'cancelled';
    if (cancelledBySchool) lesson.status = 'cancelled';

    for (const studentId of chosen) {
      const bookedAt = new Date(
        Math.min(
          lesson.startsAt.getTime() - int(1, 10) * DAY,
          now.getTime() - int(0, 72) * HOUR,
        ),
      );
      let status: BookingStatus = 'booked';
      let cancelledAt: Date | null = null;
      let instructorNote: string | null = null;
      if (cancelledBySchool) {
        status = 'cancelled';
        cancelledAt = new Date(
          Math.min(now.getTime(), lesson.startsAt.getTime() - DAY),
        );
      } else if (past) {
        status = chance(0.05) ? 'no_show' : 'completed';
        if (status === 'no_show' && chance(0.5))
          instructorNote = 'Udeblev uden afbud.';
        if (status === 'completed') {
          if (lesson.type === 'driving') {
            completedDriving.set(
              studentId,
              (completedDriving.get(studentId) ?? 0) + 1,
            );
            if (chance(0.7)) instructorNote = pick(DRIVING_NOTES);
          } else if (chance(0.1)) {
            instructorNote = pick(THEORY_NOTES);
          }
        }
      }
      if (status !== 'cancelled') {
        const list = busy.get(studentId) ?? [];
        list.push([lesson.startsAt.getTime(), lesson.endsAt.getTime()]);
        busy.set(studentId, list);
        if (status === 'booked' && lesson.type === 'driving' && !started) {
          upcomingDriving.set(
            studentId,
            (upcomingDriving.get(studentId) ?? 0) + 1,
          );
        }
      }
      bookings.push({
        id: uuid(),
        lessonId: lesson.id,
        studentId,
        status,
        bookedAt,
        cancelledAt,
        instructorNote,
        transmission: null,
      });
    }
  }

  // The gear type each driving booking was made in (ADR-035): the slot's own, or for a slot offering
  // both, alternately manual and automatic. Deterministic, so no other row changes.
  {
    const lessonGear = new Map(lessons.map((l) => [l.id, l.transmission]));
    let alternate = 0;
    for (const b of bookings) {
      const offer = lessonGear.get(b.lessonId) ?? null;
      b.transmission =
        offer === 'both'
          ? alternate++ % 2 === 0
            ? 'manual'
            : 'automatic'
          : offer;
    }
  }

  // Synthetic rows for ai_student_summaries, so every table has at least 100 rows (Introduction s. 23).
  // Clearly marked as NOT produced by a model: provider 'fake', model 'synthetic-seed'.
  const summaries: SeedSummary[] = [];
  const lessonById = new Map(lessons.map((l) => [l.id, l]));
  const goalOf = new Map(profiles.map((p) => [p.userId, p.drivingLessonsGoal]));
  for (const s of students) {
    const done = bookings
      .filter((b) => b.studentId === s.id && b.status === 'completed')
      .map((b) => ({ b, l: lessonById.get(b.lessonId)! }))
      .sort((x, y) => y.l.startsAt.getTime() - x.l.startsAt.getTime());
    if (done.length === 0) continue;
    const driving = done.filter((d) => d.l.type === 'driving').length;
    const note =
      done.find((d) => d.b.instructorNote)?.b.instructorNote ??
      'ingen noter endnu';
    const versions = chance(0.3) ? 2 : 1;
    for (let v = 0; v < versions; v++) {
      const basedOn = done.slice(v === 0 ? 0 : Math.floor(done.length / 2));
      summaries.push({
        id: uuid(),
        studentId: s.id,
        requestedBy: pick(instructors).id,
        provider: 'fake',
        model: 'synthetic-seed',
        summary:
          `Syntetisk testdata (ikke genereret af en AI-model). ${driving} af ${goalOf.get(s.id) ?? 20} ` +
          `køretimer gennemført. Seneste lærernote: "${note}"`,
        sourceLessonCount: Math.min(basedOn.length, 15),
        createdAt: new Date(basedOn[0].l.endsAt.getTime() + int(1, 48) * HOUR),
      });
    }
  }
  for (const s of summaries) {
    if (s.createdAt.getTime() > now.getTime()) s.createdAt = now;
  }

  // Smiley evaluations of completed driving lessons (ADR-035). A separate PRNG, so adding them did
  // not change any of the rows above. Scores rise with the number of lessons the student has had.
  const evalRand = prng(20261208);
  const evaluations: SeedEvaluation[] = [];
  const lessonsTaken = new Map<string, number>();
  const ordered = bookings
    .filter(
      (b) =>
        b.status === 'completed' &&
        lessonById.get(b.lessonId)!.type === 'driving',
    )
    .sort(
      (x, y) =>
        lessonById.get(x.lessonId)!.startsAt.getTime() -
        lessonById.get(y.lessonId)!.startsAt.getTime(),
    );
  for (const b of ordered) {
    const lesson = lessonById.get(b.lessonId)!;
    // Progress in 45-minute lessons, as the student_progress view counts it (ADR-036).
    const units = Math.floor(
      (lesson.endsAt.getTime() - lesson.startsAt.getTime()) / (45 * MINUTE),
    );
    const k = (lessonsTaken.get(b.studentId) ?? 0) + units;
    lessonsTaken.set(b.studentId, k);
    if (evalRand() < 0.15) continue; // not every lesson is evaluated
    const level =
      1.6 + 3.4 * Math.min((1.3 * k) / (goalOf.get(b.studentId) ?? 22), 1);
    evaluations.push({
      bookingId: b.id,
      evaluatedBy: lesson.instructorId,
      comment: b.instructorNote,
      createdAt: new Date(lesson.endsAt.getTime() + HOUR),
      scores: EVALUATION_AREA_CODES.map((areaCode) => ({
        areaCode,
        score: Math.max(
          1,
          Math.min(5, Math.round(level + (evalRand() - 0.5) * 1.6)),
        ),
      })),
    });
  }

  return { users, profiles, lessons, bookings, summaries, evaluations };
}
