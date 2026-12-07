import type { Driver } from 'neo4j-driver';
import type { toGraph } from './transform';

const BATCH = 1000;

/**
 * Step 5b "Insert nodes and relationships into Neo4j". MERGE on the Postgres id makes every run
 * idempotent. Uniqueness constraints are created first: they are Neo4j's only integrity guarantee
 * here, and they also create the index that MERGE needs to be fast (PERF s. 48).
 */
export async function loadNeo4j(
  driver: Driver,
  graph: ReturnType<typeof toGraph>,
  log: (message: string) => void,
): Promise<void> {
  const session = driver.session();
  try {
    for (const statement of [
      'CREATE CONSTRAINT user_id IF NOT EXISTS FOR (u:User) REQUIRE u.id IS UNIQUE',
      'CREATE CONSTRAINT user_email IF NOT EXISTS FOR (u:User) REQUIRE u.email IS UNIQUE',
      'CREATE CONSTRAINT lesson_id IF NOT EXISTS FOR (l:Lesson) REQUIRE l.id IS UNIQUE',
      'CREATE CONSTRAINT summary_id IF NOT EXISTS FOR (s:AiSummary) REQUIRE s.id IS UNIQUE',
      'CREATE INDEX lesson_starts IF NOT EXISTS FOR (l:Lesson) ON (l.startsAt)',
      'CREATE INDEX booked_id IF NOT EXISTS FOR ()-[b:BOOKED]-() ON (b.id)',
    ]) {
      await session.run(statement);
    }

    // Remove what no longer exists in Postgres FIRST: Neo4j ends up an exact copy, and a recreated user
    // (new id, same e-mail) cannot collide with its stale node in the unique e-mail constraint.
    // A relationship is stale when its id is gone OR when the same id now connects other nodes: the
    // seed reuses ids, and MERGE on the whole pattern would otherwise add a second relationship next
    // to the old one (found by the validation: 2155 BOOKED in Neo4j vs 2134 bookings in Postgres).
    const ids = {
      users: Object.values(graph.nodesByLabel)
        .flat()
        .map((n) => n.id),
      lessons: graph.lessons.map((l) => l.id),
      summaries: graph.summaries.map((s) => s.id),
      booked: graph.bookings.map((b) => `${b.id}|${b.studentId}|${b.lessonId}`),
      teaches: graph.lessons.map((l) => `${l.instructorId}|${l.id}`),
      about: graph.summaries.map((s) => `${s.id}|${s.studentId}`),
      requestedBy: graph.summaries.map((s) => `${s.id}|${s.requestedBy}`),
    };
    await session.run(
      `MATCH (s)-[b:BOOKED]->(l) WHERE NOT b.id + '|' + s.id + '|' + l.id IN $booked DELETE b`,
      ids,
    );
    await session.run(
      `MATCH (i)-[t:TEACHES]->(l) WHERE NOT i.id + '|' + l.id IN $teaches DELETE t`,
      ids,
    );
    await session.run(
      `MATCH (a:AiSummary)-[r:ABOUT]->(s) WHERE NOT a.id + '|' + s.id IN $about DELETE r`,
      ids,
    );
    await session.run(
      `MATCH (a:AiSummary)-[r:REQUESTED_BY]->(u) WHERE NOT a.id + '|' + u.id IN $requestedBy DELETE r`,
      ids,
    );
    await session.run(
      'MATCH (l:Lesson) WHERE NOT l.id IN $lessons DETACH DELETE l',
      ids,
    );
    await session.run(
      'MATCH (a:AiSummary) WHERE NOT a.id IN $summaries DETACH DELETE a',
      ids,
    );
    await session.run(
      'MATCH (u:User) WHERE NOT u.id IN $users DETACH DELETE u',
      ids,
    );

    const batches = async (
      rows: Record<string, unknown>[],
      cypher: string,
      name: string,
    ) => {
      for (let i = 0; i < rows.length; i += BATCH) {
        await session.executeWrite((tx) =>
          tx.run(cypher, { rows: rows.slice(i, i + BATCH) }),
        );
      }
      log(`Neo4j ${name}: ${rows.length} merged`);
    };

    // Labels cannot be parameters in Cypher, so each role is merged with its own statement.
    for (const label of ['Admin', 'Instructor', 'Student'] as const) {
      await batches(
        graph.nodesByLabel[label],
        `UNWIND $rows AS r
         MERGE (u:User {id: r.id})
         REMOVE u:Admin:Instructor:Student
         SET u += r, u:${label}`,
        `${label} nodes`,
      );
    }
    await batches(
      graph.lessons,
      `UNWIND $rows AS r
       MERGE (l:Lesson {id: r.id})
       SET l.type = r.type, l.status = r.status, l.capacity = r.capacity, l.location = r.location,
           l.transmission = r.transmission,
           l.startsAt = datetime(r.startsAt), l.endsAt = datetime(r.endsAt)
       WITH l, r
       MATCH (i:User {id: r.instructorId})
       MERGE (i)-[:TEACHES]->(l)`,
      'Lesson nodes + TEACHES',
    );
    await batches(
      graph.bookings,
      `UNWIND $rows AS r
       MATCH (s:User {id: r.studentId}), (l:Lesson {id: r.lessonId})
       MERGE (s)-[b:BOOKED {id: r.id}]->(l)
       SET b.status = r.status, b.bookedAt = datetime(r.bookedAt),
           b.cancelledAt = CASE WHEN r.cancelledAt IS NULL THEN null ELSE datetime(r.cancelledAt) END,
           b.instructorNote = r.instructorNote`,
      'BOOKED relationships',
    );
    await batches(
      graph.summaries,
      `UNWIND $rows AS r
       MERGE (a:AiSummary {id: r.id})
       SET a.provider = r.provider, a.model = r.model, a.summary = r.summary,
           a.sourceLessonCount = r.sourceLessonCount, a.createdAt = datetime(r.createdAt)
       WITH a, r
       MATCH (s:User {id: r.studentId}), (by:User {id: r.requestedBy})
       MERGE (a)-[:ABOUT]->(s)
       MERGE (a)-[:REQUESTED_BY]->(by)`,
      'AiSummary nodes',
    );
  } finally {
    await session.close();
  }
}
