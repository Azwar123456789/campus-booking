import type { AnyBulkWriteOperation, Db, Document, Filter } from 'mongodb';
import {
  COLLECTIONS,
  type AiSummaryDocument,
  type LessonDocument,
  type UserDocument,
} from '../nosql/mongo/mongo-documents';

const BATCH = 500;

/**
 * Step 5a "Insert in MongoDB collections". Idempotent: replaceOne with upsert on the Postgres id,
 * so running the migrator twice gives the same result. Documents whose id no longer exists in
 * Postgres are removed FIRST: MongoDB ends up as an exact copy, and a recreated user (new id, same
 * e-mail) cannot collide with its stale copy in the unique e-mail index (found by the NoSQL test).
 */
export async function loadMongo(
  db: Db,
  docs: {
    users: UserDocument[];
    lessons: LessonDocument[];
    summaries: AiSummaryDocument[];
  },
  log: (message: string) => void,
): Promise<void> {
  // Indexes first (MONGO s. 25, PERF s. 41–47): the API's filters and the overlap check.
  await db
    .collection(COLLECTIONS.users)
    .createIndexes([
      { key: { email: 1 }, name: 'uq_users_email', unique: true },
    ]);
  await db.collection(COLLECTIONS.lessons).createIndexes([
    { key: { status: 1, startsAt: 1 }, name: 'idx_lessons_status_starts' },
    {
      key: { 'instructor._id': 1, startsAt: 1 },
      name: 'idx_lessons_instructor_starts',
    },
    // Multikey index: one entry per embedded booking, used by the overlap check and "my bookings".
    {
      key: { 'bookings.studentId': 1, startsAt: 1 },
      name: 'idx_lessons_booking_student_starts',
    },
    { key: { 'bookings._id': 1 }, name: 'idx_lessons_booking_id' },
  ]);
  await db.collection(COLLECTIONS.aiSummaries).createIndexes([
    {
      key: { studentId: 1, createdAt: -1 },
      name: 'idx_summaries_student_created',
    },
  ]);

  await upsertAll(db, COLLECTIONS.users, docs.users, log);
  await upsertAll(db, COLLECTIONS.lessons, docs.lessons, log);
  await upsertAll(db, COLLECTIONS.aiSummaries, docs.summaries, log);
}

async function upsertAll<T extends Document & { _id: string }>(
  db: Db,
  name: string,
  docs: T[],
  log: (message: string) => void,
): Promise<void> {
  const collection = db.collection<T>(name);
  const removed = await collection.deleteMany({
    _id: { $nin: docs.map((d) => d._id) },
  } as Filter<T>);
  for (let i = 0; i < docs.length; i += BATCH) {
    const ops: AnyBulkWriteOperation<T>[] = docs
      .slice(i, i + BATCH)
      .map((doc) => ({
        replaceOne: {
          // The driver cannot prove that { _id } is a valid Filter for a generic T, so we state it.
          filter: { _id: doc._id } as Filter<T>,
          replacement: doc,
          upsert: true,
        },
      }));
    await collection.bulkWrite(ops, { ordered: false });
  }
  log(
    `MongoDB ${name}: ${docs.length} upserted, ${removed.deletedCount} removed`,
  );
}
