# ALTERNATIVES – samme domæne i relationel, dokument og graf

Projektbeskrivelsen kræver design i to andre databaseteknologier, en sammenligning, stærke eksempelqueries og en
migrationsproces. Introduction-slides (s. 24–29) kræver desuden, at samme funktionalitet faktisk kører i alle tre, og at
data flyttes af en migrator. Begge dele er opfyldt:

| | PostgreSQL 18 (primær) | MongoDB 7 | Neo4j 5 Community |
| --- | --- | --- | --- |
| Rolle | System of record: login, administration, alle skrivninger fra web og mobil | Alternativ model, samme bookingregler | Alternativ model, samme bookingregler, analyse af relationer |
| Endpoints | `/api/lessons`, `/api/bookings`, `/api/students/:id/progress` | `/api/mongo/…` | `/api/neo4j/…` |
| Kode | `src/lessons`, `src/bookings`, `src/students` | `src/nosql/mongo` | `src/nosql/neo4j` |
| Data | Seed (ADR-031) | Migratoren | Migratoren |
| Login | `campus_app` (SELECT/INSERT/UPDATE) | `campus_app` (find/insert/update, egen rolle) | `neo4j` (Community har ingen roller) |

Alle tre bruger samme JWT, samme id'er (Postgres' UUID'er) og samme svarformat. Start: `npm run nosql:up && npm run nosql:migrate`.

## 1. Datamodeller

### Relationel (normaliseret, 3NF)

```
users 1─0..1 student_profiles
users (instructor) 1─* lessons 1─* bookings *─1 users (student)
users 1─* ai_student_summaries
```

Hver fakta står ét sted. Fremskridt og optagne pladser beregnes med `COUNT`. Regler håndhæves af constraints (`EXCLUDE`, partial
unique, `CHECK`, `FOREIGN KEY`) og af bookingtransaktionen med rækkelåse. Se `DATABASE.md`.

### Dokument (MongoDB): byg dokumenterne efter, hvordan de læses

```json
// lessons
{
  "_id": "c0a1…", "type": "theory", "status": "scheduled",
  "startsAt": ISODate("2026-12-08T16:00:00Z"), "endsAt": ISODate("2026-12-08T18:00:00Z"),
  "capacity": 16, "location": "Teorilokalet",
  "instructor": { "_id": "9f2e…", "firstName": "Anna", "lastName": "Kjær" },
  "bookedCount": 11,
  "bookings": [
    { "_id": "b71c…", "studentId": "4e0d…", "student": { "firstName": "Emma", "lastName": "Hansen" },
      "status": "booked", "bookedAt": ISODate("…"), "cancelledAt": null, "instructorNote": null }
  ]
}
// users
{ "_id": "4e0d…", "email": "emma.hansen@example.com", "role": "student", "firstName": "Emma", "lastName": "Hansen",
  "isActive": true, "studentProfile": { "licenseCategory": "B", "drivingLessonsGoal": 20, "theoryLessonsGoal": 29, "startDate": "2026-09-01" } }
```

| Valg | Begrundelse (pensum) |
| --- | --- |
| Bookinger indlejres i lektionen | En lektion og dens deltagere læses altid sammen. Antallet er begrænset af `capacity` (max 40), så dokumentet vokser ikke ubegrænset (MONGO: nested data; NOSQL s. 26: embedded) |
| Lærerens navn som snapshot | Kalenderen viser navnet uden et ekstra opslag. Pris: ændres navnet, skal alle lektioner opdateres (denormalisering, NOSQL s. 29) |
| `bookedCount` gemmes | "Kun ledige" bliver en sammenligning af to felter. Ændres i samme atomare opdatering som arrayet, så det ikke kan blive forkert |
| Elevprofil indlejres i `users` | 1:1 og læses altid sammen med brugeren |
| `ai_student_summaries` er en separat collection | Historikken vokser over tid; den skal ikke ligge i elevens dokument |
| `_id` = Postgres' UUID | Samme id i alle tre databaser og i tokenet |

Fravalgt: en `bookings`-collection med referencer (`$ref`, MONGO s. 17). Den ligner tabellen, men så bliver kapacitetstjekket et
tjek på tværs af dokumenter, og fordelen ved dokumentmodellen forsvinder.

### Graf (Neo4j): relationerne er data

```
(:User:Instructor {id, firstName, …})-[:TEACHES]->(:Lesson {id, type, status, startsAt, endsAt, capacity})
(:User:Student {id, …, drivingLessonsGoal, theoryLessonsGoal})-[:BOOKED {id, status, bookedAt, cancelledAt, instructorNote}]->(:Lesson)
(:AiSummary {id, summary, model, createdAt})-[:ABOUT]->(:Student), (:AiSummary)-[:REQUESTED_BY]->(:User)
```

| Valg | Begrundelse (pensum) |
| --- | --- |
| `bookings` bliver relationen `BOOKED` med properties | Svaret på fly-øvelsen (GRAPH s. 30): en mange-til-mange-tabel med egne kolonner bliver en relation med properties |
| Roller bliver labels (`:Student`, `:Instructor`) | Labels beskriver den rolle, en node spiller (GRAPH s. 17), og kan indekseres |
| Elevprofil som properties på `:Student` | "Not all data should be nodes" (GRAPH s. 32) |
| Status, tider og typer er properties | Samme grund. En `:Status`-node ville blive en super node, som alle lektioner peger på |
| Relationsretning Student → Lesson, Instructor → Lesson | Læses som en sætning ("Emma BOOKED lesson"); kan traverseres begge veje |

## 2. Samme regler, tre mekanismer

| Regel | PostgreSQL | MongoDB | Neo4j |
| --- | --- | --- | --- |
| Læreren dobbeltbookes ikke | `EXCLUDE USING gist` (databasen) | Kun i applikationen | Kun i applikationen |
| Kapacitet | `FOR UPDATE` på lektionen + `COUNT` | Betinget `updateOne`: `$expr: {$lt: ['$bookedCount', '$capacity']}` — atomar på ét dokument | Skrivelås på `:Lesson` + `count()` |
| Samme lektion to gange | Partial unique index | `$not: {$elemMatch: …}` i samme betingede opdatering | Optælling under lås |
| Elevens overlap | `FOR UPDATE` på eleven + `tstzrange &&` | Transaktion: skriv elevens dokument først (write conflict → retry) + `$elemMatch` + tidsinterval | Skrivelås på `:Student` + mønster med tidsinterval |
| Samtidighedsmodel | Pessimistisk: den anden venter | Optimistisk: den anden afbrydes og prøves igen (`withTransaction`) | Pessimistisk: skrivelåse til commit; deadlocks prøves igen af `executeWrite` |
| Referentiel integritet | `FOREIGN KEY ... ON DELETE RESTRICT` | Ingen; migratorens validering tjekker | Ingen for properties; relationer kan ikke pege på en manglende node |
| Testet | `test/bookings.e2e-spec.ts` | `test/nosql.nosql-spec.ts` | `test/nosql.nosql-spec.ts` |

MongoDB-transaktioner på flere dokumenter kræver et replica set (MONGO dag 2). Udviklingscontaineren er derfor et
replica set med én node og en key file til intern autentificering.

## 3. Stærke queries

### PostgreSQL: belægning pr. lærer pr. uge (aggregering over tre tabeller)

```sql
SELECT u.first_name || ' ' || u.last_name AS instructor,
       date_trunc('week', l.starts_at) AS week,
       count(*) FILTER (WHERE l.type = 'driving')                       AS driving_slots,
       count(b.id) FILTER (WHERE b.status IN ('completed', 'booked'))   AS booked,
       round(100.0 * count(b.id) FILTER (WHERE b.status IN ('completed', 'booked'))
             / nullif(sum(l.capacity), 0), 1)                           AS utilisation_pct
  FROM lessons l
  JOIN users u ON u.id = l.instructor_id
  LEFT JOIN bookings b ON b.lesson_id = l.id
 WHERE l.status <> 'cancelled'
 GROUP BY 1, 2
 ORDER BY 2 DESC, 5 DESC;
```

### PostgreSQL: elever, der er tæt på køreprøven men ikke har booket (view + window function)

```sql
SELECT p.student_id, p.driving_completed, p.driving_lessons_goal,
       rank() OVER (ORDER BY p.driving_completed::numeric / p.driving_lessons_goal DESC) AS readiness_rank
  FROM student_progress p
 WHERE p.upcoming = 0 AND p.driving_completed >= p.driving_lessons_goal - 3;
```

### PostgreSQL: elevens forløb i lektioner med CTE (samme regel som `student_progress`, ADR-036)

```sql
WITH driving AS (
  SELECT b.student_id,
         l.instructor_id,
         floor(extract(epoch FROM l.ends_at - l.starts_at) / 2700)::int AS lessons
    FROM bookings b
    JOIN lessons l ON l.id = b.lesson_id
   WHERE b.status = 'completed' AND l.type = 'driving'
)
SELECT s.first_name || ' ' || s.last_name AS student,
       i.first_name AS instructor,
       sum(d.lessons) AS lessons_with_instructor,
       sum(sum(d.lessons)) OVER (PARTITION BY d.student_id) AS lessons_total
  FROM driving d
  JOIN users s ON s.id = d.student_id
  JOIN users i ON i.id = d.instructor_id
 GROUP BY d.student_id, s.first_name, s.last_name, i.first_name
 ORDER BY lessons_total DESC, student
 LIMIT 20;
```

### PostgreSQL: samme spørgsmål som Neo4j-eksemplet "3 hop" nedenfor, skrevet som joins

```sql
SELECT o.first_name || ' ' || o.last_name AS also_taught_by, count(DISTINCT b1.student_id) AS shared_students
  FROM users x
  JOIN lessons l1  ON l1.instructor_id = x.id
  JOIN bookings b1 ON b1.lesson_id = l1.id
  JOIN bookings b2 ON b2.student_id = b1.student_id
  JOIN lessons l2  ON l2.id = b2.lesson_id
  JOIN users o     ON o.id = l2.instructor_id AND o.id <> x.id
 WHERE x.email = 'anna.kjaer@example.com'
 GROUP BY o.id, o.first_name, o.last_name
 ORDER BY shared_students DESC;
```

### MongoDB: en elevs bookinger i de indlejrede dokumenter (multikey-index `idx_lessons_booking_student_starts`)

```js
const emma = db.users.findOne({ email: 'emma.hansen@example.com' })._id;
db.lessons.find(
  { bookings: { $elemMatch: { studentId: emma, status: 'booked' } }, startsAt: { $gte: new Date() } },
  { startsAt: 1, type: 1, 'instructor.firstName': 1, 'bookings.$': 1 }
).sort({ startsAt: 1 }).explain('executionStats')
```

Ét dokument pr. lektion med bookingerne indeni: kalenderen kræver ingen join, men en elevs bookinger ligger spredt i mange
dokumenter og findes via et index på et felt i et array (multikey). I SQL er det `bookings JOIN lessons WHERE student_id = …`.

### MongoDB: ledige pladser de næste 14 dage (bruger `idx_lessons_status_starts`)

```js
db.lessons.find(
  { status: 'scheduled', startsAt: { $gte: new Date(), $lt: new Date(Date.now() + 14 * 864e5) },
    $expr: { $lt: ['$bookedCount', '$capacity'] } },
  { bookings: 0 }
).sort({ startsAt: 1 }).limit(20).explain('executionStats')
```

### MongoDB: hyppigste emner i lærernes noter pr. elev (aggregation pipeline)

```js
db.lessons.aggregate([
  { $unwind: '$bookings' },
  { $match: { 'bookings.status': 'completed', 'bookings.instructorNote': { $ne: null } } },
  { $project: { studentId: '$bookings.studentId',
                words: { $split: [{ $toLower: '$bookings.instructorNote' }, ' '] } } },
  { $unwind: '$words' },
  { $match: { words: { $in: ['rundkørsel', 'parkering', 'motorvej', 'vigepligt', 'skulderkig', 'bakning'] } } },
  { $group: { _id: { student: '$studentId', topic: '$words' }, n: { $sum: 1 } } },
  { $sort: { n: -1 } },
  { $limit: 20 }
])
```

### MongoDB: belægning pr. lærer (samme spørgsmål som den første SQL)

```js
db.lessons.aggregate([
  { $match: { status: { $ne: 'cancelled' } } },
  { $group: { _id: { instructor: '$instructor._id', name: '$instructor.lastName',
                     week: { $dateTrunc: { date: '$startsAt', unit: 'week' } } },
              seats: { $sum: '$capacity' },
              booked: { $sum: { $size: { $filter: { input: '$bookings', cond: { $in: ['$$this.status', ['booked', 'completed']] } } } } } } },
  { $project: { utilisationPct: { $round: [{ $multiply: [{ $divide: ['$booked', '$seats'] }, 100] }, 1] } } },
  { $sort: { '_id.week': -1, utilisationPct: -1 } }
])
```

Ingen join: lærerens navn ligger allerede i dokumentet.

### Neo4j: elever, der har gået på samme teorihold som Emma (2 hop)

```cypher
MATCH (emma:Student {email: 'emma.hansen@example.com'})-[:BOOKED {status: 'completed'}]->(t:Lesson {type: 'theory'})
      <-[:BOOKED {status: 'completed'}]-(other:Student)
RETURN other.firstName + ' ' + other.lastName AS classmate, count(t) AS sharedClasses
ORDER BY sharedClasses DESC LIMIT 10;
```

### Neo4j: hvilke lærere har elever, der er gået fra lærer X, haft? (3 hop)

```cypher
MATCH (x:Instructor {email: 'anna.kjaer@example.com'})-[:TEACHES]->(:Lesson)<-[:BOOKED]-(s:Student)
      -[:BOOKED]->(:Lesson)<-[:TEACHES]-(other:Instructor)
WHERE other <> x
RETURN other.firstName + ' ' + other.lastName AS alsoTaughtBy, count(DISTINCT s) AS sharedStudents
ORDER BY sharedStudents DESC;
```

I SQL er det samme spørgsmål fire joins (lessons → bookings → bookings → lessons) og en self-join på `users`.

### Neo4j: korteste vej mellem to elever via fælles lektioner

```cypher
MATCH p = shortestPath((a:Student {email: 'emma.hansen@example.com'})-[:BOOKED*..6]-(b:Student {email: 'oliver.madsen@example.com'}))
RETURN [n IN nodes(p) | coalesce(n.firstName, n.type)] AS path;
```

Den slags spørgsmål (hvem kender hvem, hvor mange hop) er grafdatabasens styrke (GRAPH s. 28–29). Bookingsystemets
egne operationer er det ikke.

### Neo4j: PROFILE viser, at indexet bruges (PERF s. 48)

```cypher
PROFILE MATCH (l:Lesson) WHERE l.startsAt >= datetime() AND l.startsAt < datetime() + duration('P14D') RETURN count(l);
```

## 4. Sammenligning

| Kriterium | PostgreSQL | MongoDB | Neo4j |
| --- | --- | --- | --- |
| Referentiel integritet | Stærk: FK, CHECK, EXCLUDE i databasen | Ingen; ansvaret ligger i koden og i validering | Delvis: relationer peger altid på noder; properties kan ikke valideres uden Enterprise |
| Normalisering | 3NF; afledte data beregnes | Bevidst denormaliseret (snapshot, `bookedCount`); dubletter skal holdes ajour | Normaliseret i strukturen; relationer i stedet for join-tabeller |
| Transaktioner og samtidighed | ACID, rækkelåse, isolationsniveauer | ACID på ét dokument; flere dokumenter kræver replica set og retry | ACID, skrivelåse på noder og relationer |
| Komplekse queries | Joins, aggregering, window functions, views | Aggregation pipeline; svag til joins (`$lookup`) | Mønstre og variable stier; svag til aggregering over hele datasættet |
| Skemaændringer | Migrations; strengt skema | Fleksibelt skema; gamle dokumenter kan have gammel form | Fleksibelt; labels og properties tilføjes frit |
| Skalering | Vertikal; read replicas; partitionering | Horisontal med sharding (shard key fx `instructor._id`) | Primært vertikal; read replicas (Enterprise) |
| Sikkerhed | Roller, `GRANT`/`REVOKE`, row level security, views | Brugere og custom roles pr. collection og handling | Community: én bruger. RBAC kræver Enterprise |
| CAP (NOSQL s. 48) | Én node: CA. Med synkron replikering: CP | Replica set: CP som standard (skriv til primær med `w: majority`) | Cluster: CP |
| Bedst til i dette domæne | Booking med hårde regler | Kalendervisning og elevens egen app (ét dokument pr. lektion) | Analyse af relationer mellem elever, lærere og hold |

**Konklusion:** PostgreSQL er det rigtige valg som primær database. Bookingsystemet er CRUD med hårde regler for samtidighed
og integritet, og det er netop her, relationelle constraints og transaktioner er stærkest. En grafdatabase til et simpelt
CRUD-system er en af de typiske fejl i Neo4j-slidesene (s. 32). MongoDB ville være et godt valg, hvis læsningen af kalenderen
skulle skaleres horisontalt; prisen er, at reglerne flyttes fra databasen til koden. Neo4j giver værdi som et analyse-lag
ved siden af (polyglot persistence, NOSQL s. 58), ikke som erstatning.

## 5. Migrationsprocessen (ADR-033)

Følger "Migration Flow" (Introduction s. 27). Kode: `src/migrator/`. Kør: `npm run nosql:migrate` (`--target=mongo|neo4j|all`).

1. **Forbind til Postgres** som `campus_readonly`. Migratoren kan ikke ændre kilden (least privilege).
2. **Extract:** fire queries i én `REPEATABLE READ`-transaktion, der er `READ ONLY`. Alle ser samme snapshot, så en booking
   kan ikke pege på en lektion, der kom til midt i udtrækket.
3. **Forbind til MongoDB** som `campus_migrator` (readWrite + dbAdmin) og til Neo4j.
4. **Transform** (rene funktioner, unit-testet i `transform.spec.ts`): dokumenter med indlejrede bookinger og afledt
   `bookedCount`; noder, labels og relationer til grafen.
5. **Load:** indexes og constraints først. Derefter `replaceOne` med `upsert` i MongoDB og `MERGE` i Neo4j i bidder á 500/1000.
   Begge er idempotente: en ny kørsel giver samme resultat. **Først** fjernes det, der ikke længere findes i Postgres
   (også relationer, hvis id peger på nye endepunkter), så en genoprettet e-mail ikke rammer en unik constraint.
6. **Validér:** antal brugere, lektioner, bookinger og AI-opsummeringer; antal bookinger pr. status; at summen af `bookedCount`
   er lig antallet af aktive bookinger; stikprøve af hver 20. booking; at ingen lektion mangler en lærer. Afvigelser giver
   exit-kode 2.

**Ingen transaktion på tværs af tre databaser.** Distribuerede transaktioner (XA, `xa transactions.sql`) understøttes ikke
mellem Postgres, MongoDB og Neo4j. I stedet sikres korrektheden af idempotens og validering. Fejler en kørsel halvvejs, køres
den bare igen (samme idé som Saga-mønstret: TX s. 42–44).

**I drift** ville en engangsmigrering ske i en skrivepause: API'et i read-only, migrator, validering, omstilling. Skal
databaserne holdes i sync løbende, er alternativerne dual write fra API'et (risiko for at de to skrivninger ikke begge lykkes)
eller change data capture fra Postgres' WAL (fx Debezium), som er den robuste løsning.

**Fravalgt:** `mongoimport` og `neo4j-admin import` fra CSV (hurtigt, men ingen transformation, validering eller idempotens);
direkte `$lookup` fra Postgres-tabeller (findes ikke).
