import type { Db } from 'mongodb';
import type { Driver } from 'neo4j-driver';
import { COLLECTIONS } from '../nosql/mongo/mongo-documents';
import type { SourceData } from './extract';

export interface Check {
  check: string;
  postgres: number;
  mongodb?: number;
  neo4j?: number;
  ok: boolean;
}

/**
 * Step 6 "Validation & verification": counts per entity and per booking status, the derived seat
 * counter, and spot checks of individual bookings (Introduction s. 27).
 */
export async function validate(
  src: SourceData,
  mongo: Db | null,
  neo4jDriver: Driver | null,
): Promise<Check[]> {
  const statuses = ['booked', 'cancelled', 'completed', 'no_show'] as const;
  const expected: Record<string, number> = {
    users: src.users.length,
    lessons: src.lessons.length,
    bookings: src.bookings.length,
    aiSummaries: src.summaries.length,
    ...Object.fromEntries(
      statuses.map((s) => [
        `bookings.${s}`,
        src.bookings.filter((b) => b.status === s).length,
      ]),
    ),
  };
  const sample = src.bookings.filter(
    (_, i) => i % Math.max(1, Math.floor(src.bookings.length / 20)) === 0,
  );
  expected['spot check: sampled bookings found'] = sample.length;

  const actual: Record<'mongodb' | 'neo4j', Record<string, number>> = {
    mongodb: {},
    neo4j: {},
  };

  if (mongo) {
    const lessons = mongo.collection(COLLECTIONS.lessons);
    const m = actual.mongodb;
    m.users = await mongo.collection(COLLECTIONS.users).countDocuments();
    m.lessons = await lessons.countDocuments();
    m.aiSummaries = await mongo
      .collection(COLLECTIONS.aiSummaries)
      .countDocuments();
    const byStatus = await lessons
      .aggregate<{ _id: string; n: number }>([
        { $unwind: '$bookings' },
        { $group: { _id: '$bookings.status', n: { $sum: 1 } } },
      ])
      .toArray();
    m.bookings = byStatus.reduce((sum, r) => sum + r.n, 0);
    for (const s of statuses)
      m[`bookings.${s}`] = byStatus.find((r) => r._id === s)?.n ?? 0;
    const [seats] = await lessons
      .aggregate<{ n: number }>([
        { $group: { _id: null, n: { $sum: '$bookedCount' } } },
      ])
      .toArray();
    m['bookedCount (derived) = active bookings'] = seats?.n ?? 0;
    expected['bookedCount (derived) = active bookings'] =
      expected['bookings.booked'];
    // Count the embedded bookings, not the lesson documents: two sampled bookings can sit in
    // the same theory class document.
    const [found] = await lessons
      .aggregate<{ n: number }>([
        { $match: { 'bookings._id': { $in: sample.map((b) => b.id) } } },
        { $unwind: '$bookings' },
        { $match: { 'bookings._id': { $in: sample.map((b) => b.id) } } },
        { $count: 'n' },
      ])
      .toArray();
    m['spot check: sampled bookings found'] = found?.n ?? 0;
  }

  if (neo4jDriver) {
    const session = neo4jDriver.session();
    try {
      const n = actual.neo4j;
      const one = async (cypher: string, params = {}) =>
        (await session.run(cypher, params)).records[0].get(0) as number;
      n.users = await one('MATCH (u:User) RETURN count(u)');
      n.lessons = await one('MATCH (l:Lesson) RETURN count(l)');
      n.aiSummaries = await one('MATCH (a:AiSummary) RETURN count(a)');
      n.bookings = await one('MATCH ()-[b:BOOKED]->() RETURN count(b)');
      for (const s of statuses) {
        n[`bookings.${s}`] = await one(
          'MATCH ()-[b:BOOKED {status: $s}]->() RETURN count(b)',
          { s },
        );
      }
      n['spot check: sampled bookings found'] = await one(
        `MATCH (s:Student)-[b:BOOKED]->(l:Lesson) WHERE b.id IN $ids RETURN count(b)`,
        { ids: sample.map((b) => b.id) },
      );
      n['lessons without instructor'] = await one(
        'MATCH (l:Lesson) WHERE NOT (:Instructor)-[:TEACHES]->(l) RETURN count(l)',
      );
      expected['lessons without instructor'] = 0;
    } finally {
      await session.close();
    }
  }

  return Object.entries(expected).map(([check, postgres]) => {
    const row: Check = { check, postgres, ok: true };
    if (mongo && check in actual.mongodb) row.mongodb = actual.mongodb[check];
    if (neo4jDriver && check in actual.neo4j) row.neo4j = actual.neo4j[check];
    row.ok = [row.mongodb, row.neo4j].every(
      (v) => v === undefined || v === postgres,
    );
    return row;
  });
}
