# Synopsis – disposition (Databaser 2, aflevering 10/12)

Krav (KEA): 3–5 normalsider á 2.400 anslag = **7.200–12.000 anslag** inkl. mellemrum og fodnoter. Forside,
indholdsfortegnelse, bilag og figurer tæller ikke. Tre dele: kontekst, design- og metodevalg, refleksion.
Synopsen er udgangspunkt for 15 minutters eksamination, så hvert valg, du nævner, skal du kunne forsvare.

**Dette er en disposition, ikke en tekst.** Du skriver selv. Spørgsmålene under hvert afsnit er dem, censor kan stille;
skriv dine egne svar, og brug tallene fra tabellen nederst som belæg.

## Forslag til tegnbudget (ca. 11.000)

| Afsnit | Anslag | Figur (tæller ikke) |
| --- | --- | --- |
| 1. Projektkontekst | 1.800 | ER-diagram (`DATABASE.md`) |
| 2.1 Valg af databaseteknologi | 1.300 | – |
| 2.2 Datamodel og integritet | 1.200 | – |
| 2.3 Transaktioner og samtidighed | 1.800 | Bookingflowet med låse (`ARCHITECTURE.md`) |
| 2.4 Performance og indexes | 1.300 | Tabel med E1, E6, E4 |
| 2.5 Sikkerhed | 1.000 | Tabel over de fire logins |
| 2.6 Alternative designs og migration | 1.500 | Dokument- og grafmodel (`ALTERNATIVES.md`) |
| 3. Refleksion | 2.000 | – |

## 1. Projektkontekst

Pointer: en rigtig køreskole (Campus Køreskole, Køge) med fiktive data. Elever booker køretimer og teorihold, lærere
opretter og afslutter lektioner. De krav, der gør databasen central: mange elever om få pladser på samme tid, regler der
aldrig må brydes (ingen dobbeltbooking, kapacitet, frister), historik der bevares (intet slettes), fremskridt der skal
være korrekt. Systemet findes i tre databaser med samme funktionalitet.

- Hvilken forretningsregel ville koste mest, hvis databasen svigtede? Hvorfor?
- Hvor mange elever og lektioner skal systemet kunne bære, og hvad betyder det for designet?

## 2. Design- og metodevalg

**2.1 Teknologi.** PostgreSQL frem for MySQL (exclusion constraints, range-typer, partial indexes) og frem for NoSQL
(referentiel integritet, ACID for bookinger). ADR-004 og `ALTERNATIVES.md` afsnit 4.
- Hvad kunne MySQL ikke, som projektet har brug for? Hvad ville du have gjort i MySQL i stedet?

**2.2 Datamodel.** 3NF, afledte data beregnes (view `student_progress`), forsvar i lag: constraints i databasen + regler i
servicen. UUID som nøgle: fordel (kan ikke gættes) og pris (16 bytes, spredte inserts; `uuidv7()` som alternativ).
- Hvorfor håndhæve en regel i databasen, når servicen allerede tjekker den?

**2.3 Transaktioner.** `FOR UPDATE` på elev og derefter lektion; fast rækkefølge mod deadlocks; `READ COMMITTED` i stedet for
`SERIALIZABLE`; transaktionsgrænsen i servicelaget; AI-kaldet uden for transaktionen. Gennemførelse af en lektion som én
transaktion over to tabeller. MongoDB optimistisk (write conflict og retry), Neo4j pessimistisk (låse på noder).
Tests: 8 elever om 3 pladser giver præcis 3 bookinger i alle tre databaser.
- Hvad sker der præcis, når to elever booker den sidste plads samtidig? Hvorfor virker det under `READ COMMITTED`?
- Hvorfor ikke `SERIALIZABLE`? Hvad ville det kræve af koden?

**2.4 Performance.** Metode: mål applikationens egne queries på 333.640 lektioner à 90 min (PostgreSQL 18.7, median af 5 varme kørsler) med `EXPLAIN (ANALYZE, BUFFERS)`, forsøg
fra slidesene på eget skema, behold, opret eller forkast med tal. Største gevinst kom fra en omskrivning af queryen (E6).
- Hvorfor oprettede du ikke composite-indexet, selvom det var ca. 4 gange hurtigere?

**2.5 Sikkerhed.** Fire logins efter least privilege; trusselsmodel (hvad kan en angriber med API'ets login?); bcrypt;
parametre; testet gendannelse af backup; dataminimering i AI-prompten; hemmeligheder delt i to filer i produktion.
- Hvad er det værste, en angriber kan gøre i dag, hvis API'et bliver overtaget?

**2.6 Alternativer og migration.** Dokumentmodel (bookinger indlejret, `bookedCount` denormaliseret) og grafmodel (`BOOKED`
som relation med properties). Sammenligningstabel. Migrator: extract fra et read-only snapshot → transform → idempotent
load → validering; ingen distribueret transaktion.
- Hvornår ville MongoDB eller Neo4j være det bedste valg til netop dette system?
- Hvad sker der, hvis migratoren stopper halvvejs?

## 3. Refleksion

Kvalitet (tests mod rigtige databaser, CI, `migration:check`), bæredygtighed (migrations i små trin, ADR'er, dokumentation)
og videre udvikling. Kendte begrænsninger: lærerens overlap håndhæves kun i Postgres; ingen audit-log endnu; én node; AI kan
tage fejl. Næste skridt: audit-triggers, point-in-time recovery, change data capture i stedet for engangsmigrering,
keyset-pagination.

**Din egen læring** – kun du kan skrive dette afsnit:
- Hvad overraskede dig mest? (Fx at planneren valgte et andet index end forventet, eller at Postgres og MySQL opfører sig
  forskelligt under samme isolationsniveau.)
- Hvad ville du gøre anderledes, hvis du startede forfra?
- Hvordan har du brugt AI i udviklingen, og hvordan har du sikret, at du forstår og kan forsvare koden?

## Tal og belæg, du kan henvise til

| Hvad | Tal | Kilde |
| --- | --- | --- |
| Testdata | 164 brugere, 150 profiler, ca. 2.400 lektioner, ca. 2.100 bookinger | ADR-031 |
| Performance-datasæt | 333.640 lektioner (90 min), 291.293 bookinger, 6.076 brugere, 165 MB; PostgreSQL 18.7 | `PERFORMANCE.md` |
| Index på `starts_at` | 19,990 ms → 0,029 ms (ca. 690 ×, median af 5) | E1 |
| Funktion på kolonnen | 44,574 ms → 0,060 ms | E2 |
| Total med `count(*) OVER ()` | 7,839 ms → 0,444 ms (ca. 18 ×) | E6 |
| Composite `(instructor_id, starts_at)` | 0,639 ms → 0,148 ms; under 1 ms, ikke oprettet | E4 |
| Samtidighed | 8 elever om 3 pladser → præcis 3 bookinger (Postgres, MongoDB, Neo4j) | `bookings.e2e-spec.ts`, `nosql.nosql-spec.ts` |
| Least privilege | `campus_app`: ingen `DELETE`, `TRUNCATE`, DDL; `lock_timeout` 3 s | `privileges.e2e-spec.ts` |

## Kilder

Undervisningsmaterialet i Databaser 2 (se `CURRICULUM.md` for forkortelser og sidetal), PostgreSQL-dokumentationen
(kapitel 13 "Concurrency Control" og 11 "Indexes"), MongoDB-dokumentationen om transaktioner, Neo4j Cypher Manual.
