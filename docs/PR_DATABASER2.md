## Hvad

Alle krav til Databaser 2 (KEA 9941202), samlet i én PR fra `feat/prod-server`. Branches er stablet og pushet hver for sig,
så historikken kan læses i rækkefølge: `feat/auth` → `feat/db-exam-plan` → `feat/db-roles` → `feat/lessons` →
`feat/seed-volume` → `feat/index-analysis` → `feat/ai-summaries` → `feat/nosql` → `feat/deploy` → `feat/demo-sql` →
`docs/db-exam-status` → `feat/prod-server`.

- Auth: JWT, globale guards, roller (ADR-027)
- Fire databaselogins efter least privilege (ADR-028)
- Lektionsmodul: filtrering, pagination, gennemførelse/aflysning i én transaktion over to tabeller, noter, fremskridts-view (ADR-029)
- Syntetiske testdata, ≥ 100 rækker i alle tabeller (ADR-031)
- Indexanalyse med `EXPLAIN (ANALYZE, BUFFERS)` på 334.080 lektioner, PG 16 og 18 (`docs/PERFORMANCE.md`)
- AI-opsummeringer gemt i databasen; Ollama lokalt, slået fra i produktion (ADR-030)
- MongoDB og Neo4j med samme bookingregler + migrator med validering (ADR-032, ADR-033, `docs/ALTERNATIVES.md`)
- Produktion: image, Caddy/HTTPS, deploy-workflow, backup med gendannelsestest, server-scripts (ADR-026, ADR-034)
- `docs/CURRICULUM.md`, `docs/SYNOPSIS_OUTLINE.md`, DataGrip-demo-scripts

## Hvordan testet

`bash scripts/verify-db-exam.sh` på udviklerens Mac 2026-12-07: alle trin OK på PostgreSQL 18, MongoDB 7 og Neo4j 5 —
66 e2e- og 6 unit-tests, 9 NoSQL-tests, migratorens 11 valideringer, backup + gendannelse, Docker-image, `npm audit`.
Fejl fundet under verifikationen er rettet ved roden; ingen tests eller constraints er svækket (se `PROJECT_STATUS.md`).

## Review

Se især: `apps/api/src/database/role-statements.ts`, `apps/api/src/lessons/lessons.service.ts` (`complete`),
`apps/api/src/nosql/*/…-bookings.service.ts` (samtidighed), `apps/api/src/migrator/`, `infra/deploy-on-server.sh`.

## AI-medvirken

Udarbejdet med AI-assistance (Claude) efter processen i `docs/AI_COLLABORATION.md`. Udvikleren har truffet beslutningerne,
kørt verifikationen og reviewet ændringerne.
