# 04 – Proces, projektstyring og Git

> Alt her er udledt af Git-historikken, `docs/PLAN.md` og `docs/AI_COLLABORATION.md`. Der er ikke opfundet sprints,
> stand-ups eller en Kanban-tavle. Hvor der mangler data, står det.

## Den faktisk brugte proces

Projektet er lavet af én studerende (godkendt gruppe på én), som også er ejer af køreskolen, med Claude (chat og Claude
Code) som AI-assistent. Processen var iterativ og deadline-styret, ikke Scrum.

| Periode | Iteration | Styring | Spor i repoet |
| --- | --- | --- | --- |
| 25.–26.11 | Krav, arkitektur, monorepo, lokal database | 10-dages plan med MoSCoW (`PLAN.md`); GitHub milestones og issues oprettet 25.11 (ifølge `AI_COLLABORATION.md`) | PR #12–#15, ADR-001–022 |
| 2.12 | Bookingtransaktion og auth (rykket frem pga. Databaser 2) | Plan ændret og begrundet | `feat/booking-transaction`, `feat/auth` |
| 7.–10.12 | Databaser 2: alle krav, produktion, P0-portal | Kravmatrix med evidens (`REQUIREMENTS.md`), ejerens beslutninger (`PRODUCT_REQUIREMENTS.md`) | PR #17–#24, tags `exam-verified-2026-12-07`, `synopsis-2026-12-10` |
| 9.12 | Full-stack etape 1–3: mobilappen | Etaper beskrevet i chat og logget | `feat/fullstack-ai` |
| 16.12 | Demomiljø, kørelærerværktøjer, feature freeze kl. 21.38 | Skriftlige krav i chat; godkendelse før hver udrulning | Tags `demo-2026-12-16` til `-v7` |
| 17.12 | Audit, oprydning, dokumentation | Audit-dokument og godkendt oprydningsplan | Commits 17.12 |

**Commits pr. dag:** 25.11: 9 · 26.11: 8 · 2.12: 7 · 7.12: 35 · 8.12: 6 · 9.12: 31 · 10.12: 6 · 16.12: 38 · 17.12: oprydning og
docs. I alt 144 commits på `feat/fullstack-ai` ved skrivningen 17.12.

**Projektstyring, ærligt beskrevet.** I starten blev der brugt GitHub issues og milestones og én PR pr. opgave. Fra
Databaser 2-fasen blev styringen flyttet til dokumenter i repoet (kravmatrix, status, ADR'er) og skriftlige krav i chatten,
fordi det var hurtigere for én person med to eksamener tæt på hinanden. Der er ikke brugt en Kanban-tavle; om GitHub
Projects blev oprettet, kan kontrolleres med `gh project list`. Det er et relevant refleksionspunkt: dokumentstyring gav
sporbarhed (evidens pr. krav), men mindre overblik over igangværende arbejde end en tavle.

**Konventioner:** Conventional Commits på engelsk (fordeling: docs 45, feat 34, chore 20, fix 18, test 4, refactor 4,
ci 4, perf 3, build 1, talt 17.12 før oprydningen), ingen force push, historik og tags ændres aldrig (`CLAUDE.md`).

## Branching-strategien

```mermaid
gitGraph
  commit id: "skelet (PR #12-15)"
  branch feat/booking-transaction
  commit
  checkout main
  merge feat/booking-transaction
  branch feat/prod-server
  commit id: "Databaser 2-krav"
  checkout main
  merge feat/prod-server id: "PR #17"
  commit id: "PR #19-24" tag: "synopsis-2026-12-10"
  branch feat/fullstack-ai
  commit id: "mobil etape 1-3"
  checkout main
  checkout feat/fullstack-ai
  commit id: "demo, staff-tools" tag: "demo-2026-12-16-v7"
  commit id: "oprydning 17.12"
```

| Element | Regel |
| --- | --- |
| `main` | Altid den afleverede, verificerede version. Kun via PR. Produktionen deployes fra `v*`-tags på main |
| Feature branches | `feat/…`, `fix/…`, `docs/…`, `chore/…`, én opgave pr. branch, PR mod `main` (indtil 10.12) |
| `feat/fullstack-ai` | Langlivet integrationsbranch for Full-stack (fra 9.12). PR #22 mod `main` holdes åben, men merges ikke, så Databaser 2-versionen ikke ændres |
| Sikkerhedsbranch | `backup/fullstack-ai-before-main-merge-2026-12-16` før `main` blev merget ind i branchen |
| Tags | Beskytter afleverede versioner (`synopsis-…`, `exam-verified-…`) og navngiver hver demoudrulning (`demo-…`) |

**Fordele (set i projektet):**

- Den bedømte Databaser 2-version kunne ikke ændres ved et uheld; produktionen kørte uændret, mens Full-stack udviklede sig.
- Tags gjorde rollback konkret: demoen gik V6 → V5 → V7 på få minutter.
- PR'er gav CI på hver ændring; CI fangede en Next.js-buildfejl, som lokale tjek ikke fangede.

**Ulemper (set i projektet):**

- Den langlivede branch drev fra `main` (71 commits foran `main` 17.12); `main` måtte merges ind i branchen 16.12 med en konflikt i README.
- Arbejdet på `feat/fullstack-ai` skete i lange stræk uden små PR'er, så CI kørte på store samlede ændringer.
- To "sandheder" (main og branchen) gør det sværere at forklare, hvilken version der er hvilken; det kræver README-tabellen.

## Sammenligning med andre strategier

| | Vores model | GitHub Flow | Trunk-based development | Git Flow |
| --- | --- | --- | --- | --- |
| Hovedgren | `main` = afleveret version | `main` altid deploybar | Trunk, alle integrerer dagligt | `main` + `develop` |
| Feature branches | Korte (indtil 10.12) + én langlivet | Korte, PR, merge og deploy | Meget korte eller ingen; feature flags | `feature/*` fra `develop` |
| Releases | Tags (`synopsis-…`, `demo-…`, `v*`) | Deploy ved merge | Kontinuerligt fra trunk | `release/*` og `hotfix/*` |
| Passer til | To eksamensversioner fra samme kode | Ét produkt, ét team, hyppige deploys | Erfarne teams med stærk CI og feature flags | Planlagte, versionerede releases |
| Ulempe her | Drift mellem grene | Ville have ændret Databaser 2-versionen ved hver merge | Kræver feature flags for at skjule ufærdige features | Tung for én udvikler |

**Konklusion til rapporten:** Til og med 10.12 var processen tæt på GitHub Flow. Derefter blev den en bevidst afvigelse:
en langlivet branch, fordi to eksamener skulle bedømmes på hver sin version. Efter eksamen ville en tilbagevenden til
GitHub Flow (merge, små PR'er, deploy ved tag) være det naturlige.
