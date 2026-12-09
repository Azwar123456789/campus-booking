# AI_COLLABORATION – hvordan AI bruges i projektet

Eksamensbeskrivelsen kræver en struktureret proces for at tilføje AI-skrevet kode og kvalitetssikre,
at den ikke ødelægger projektet. Denne fil beskriver processen og logger, hvordan den er brugt.

## Roller

- **Udvikleren** er projektansvarlig: træffer arkitektur-, sikkerheds- og prioriteringsbeslutninger, reviewer og merger.
- **Claude (chat)** bruges til analyse, planlægning, arkitektur og eksamenstræning.
- **Claude Code (terminal)** implementerer opgaver i repoet efter `CLAUDE.md`.

## Processen for én opgave

1. **Issue** på GitHub med acceptkriterier.
2. **Branch** `feat/<emne>` oprettes.
3. **Prompt** til Claude Code: issue-nummer, acceptkriterier, filer der må røres.
4. **Implementering** i små commits.
5. **Automatisk kvalitetssikring:** lint, typecheck, unit- og e2e-tests lokalt og i GitHub Actions.
6. **Manuel review** af udvikleren: læs diff'en, stil spørgsmål, bed om forklaring af det, der er uklart.
7. **Merge** først når CI er grøn og udvikleren kan forklare ændringen.
8. **Log** nedenfor.

## Fordeling af arbejdet (fra 2026-12-09)

Hver større opgave logges med, hvad **udvikleren selv** har gjort (beslutninger, afprøvning, review, verifikation,
egne ændringer), og hvad **AI har assisteret med** (forslag, kode, dokumentation, fejlfinding). Commits har ikke længere
en `Co-Authored-By`-linje; denne log er dokumentationen af AI-assistancen. Ældre commits beholder deres linjer uændret.

| Dato | Opgave | Udvikleren selv | AI-assistance |
| --- | --- | --- | --- |
| 2026-12-09 | Faste projektregler | Formulerede reglerne for Git, samarbejde og beskyttelse af Databaser 2 | Skrev reglerne ind i `CLAUDE.md`, `docs/DEVELOPMENT.md` og denne fil; satte `attribution` i `.claude/settings.json` |
| 2026-12-09 | Full-stack etape 1: branch, kravmatrix, mobilappens navigation, login og ledige tider | Besluttede omfang, elev-app, teknologier efter undervisningen og branchnavn. Installerede `expo-secure-store` og committede det; kørte `npm run check` (bestået); satte den lokale API-forbindelse op; forbandt DataGrip til PostgreSQL som `campus_readonly` og fandt en elevkonto med SQL; testede login og ledige tider i browser og på fysisk iPhone og navigationen til bookingdetaljer i browseren; skrev selv visningen af `lesson.location` i `lesson-card.tsx` (conditional rendering), formaterede, typecheckede og committede; fjernede `expo-env.d.ts` fra Git. Fandt UI-fejl på iPhone (gemt til etape 3). Endnu ikke verificeret: visning af lokation og de resterende login-tests | Kortlagde endpoints og Expo-opsætning; flyttede API-typer, fejltekster og datoformatering til `shared`; skrev skærme, API-klient, session og token-lager; ADR-037; opdaterede kravmatricen; vejledte i installation, DataGrip-forespørgsel og den egne kodeændring |
| 2026-12-09 | Full-stack etape 2: filtre, booking, mine bookinger, afbestilling, fremskridt | Besluttede omfanget og kravene (genbrug af endpoints, ingen nye biblioteker, små commits). Afprøvning på Mac og iPhone udestår | Flyttede lektionsenheder, statusetiketter og afbestillingsfrist til `shared` med unit tests (Nodes testrunner); skrev `useApi`-hook med `useFocusEffect`, filtre, bookingskærm, bookingkort med totrins-afbestilling, fremskridtsskærm; kontrollerede typecheck og formatering fra en ren checkout uden `expo-env.d.ts` |
| 2026-12-09 | Full-stack etape 3: UI-rettelser på iPhone | Testede etape 2 på fysisk iPhone og beskrev fejlene præcist (skjult indhold øverst, filtre utilgængelige, tandhjul over "Log ud", manglende ikoner og navigation); stillede krav om årsagsanalyse frem for hardcodede afstande. Afprøvning af rettelserne på iPhone udestår | Fandt årsagen i Expo Routers kildekode: på iOS 26 er en native Stack-header uden baggrund gennemsigtig (Liquid Glass), og indholdet tegnes under den. Fælles `headerOptions` og `scrollProps` (`contentInsetAdjustmentBehavior`), ikoner med `expo-symbols` (allerede installeret), "Log ud" flyttet til Fremskridt, knap til ledige tider, 44 pt trykflader, dansk datoformat; tjekkede web-buildet med skærmbilleder i telefon- og desktopbredde |
| 2026-12-09 | Profil-fane, Bruno, diagrammer, README, plan for mobil-deployment | Testede booking og afbestilling på iPhone; besluttede Profil-fanen og rækkefølgen af de resterende eksamenskrav; godkender al udrulning selv. Afprøvning af Profil, Bruno-samlingen og README udestår | Profil-fane med fælles `Card`/`InfoRow`; Bruno-samling (OpenCollection YAML) med scripts og assertions; sekvens-, tilstands- og navigationsdiagrammer kontrolleret mod koden og renderet med Mermaid CLI; README skrevet efter eksamensbeskrivelsens punkter; `MOBILE_DEPLOYMENT.md` med muligheder, pris og godkendelsestrin |

## Log (til og med 2026-12-08)

| Dato | Opgave | Hvad AI lavede | Hvad blev rettet/afvist ved review | Lært |
| --- | --- | --- | --- | --- |
| 2026-11-25 | Analyse og projektplan | Kravanalyse, requirements matrix, arkitektur, ER-udkast, 10-dages plan | Udvikleren valgte bcrypt frem for argon2, projektnavn `campus-booking`, NestJS 11 | Eksamen bedømmer forståelse og struktur |
| 2026-11-25 | Projektmappe | CLAUDE.md, AGENTS.md, README-skabelon, DECISIONS, check-env-script | – | – |
| 2026-11-25 | Fælles kontekst | PLAN.md, ADR-011, samlet bootstrap-prompt, så Claude-appen og Claude Code bruger samme filer | Udvikleren besluttede domæne, fravalg af TestFlight, CX23 som udgangspunkt | Kontekst skal bo i repoet, ikke i en chat |
| 2026-11-25 | Bootstrap (Claude Code) | Gennemgik projektfilerne og fandt 2 modstride og 5 uklarheder (nu åbne punkter i PROJECT_STATUS). Kørte miljøtjek og skrev `docs/ENVIRONMENT.md` og `.nvmrc`. Installerede `gh` efter ok. Lavede `git init` og oprettede privat GitHub-repo. | Udvikleren besluttede: Node 24, OrbStack via projektspecifik context, ingen Xcode, HTTPS-login. Agentens påstand om, at Claude Code manglede, blev undersøgt: forkert. PATH var blot forældet i agentens shell. Undtagelse: bootstrap-commits går direkte på `main`, fra Dag 1 kun via PR. | Verificér, før du dokumenterer. Et værktøjs-output kan afspejle agentens miljø, ikke maskinens |
| 2026-11-25 | Dag 1: ADR'er, C4, monorepo, CI | Skrev ADR-012-020 ud fra udviklerens godkendte beslutninger og præciseringer, oprettede milestones og issues, scaffoldede de tre apps med de officielle generatorer, satte Prettier, typecheck og CI op og rettede 2 lint- og 2 typefejl i skabelonkoden | Udvikleren præciserede: elevlås mod samtidige overlap, CSRF på Next.js-laget, 60 min token, foreløbige regler. Udvikleren reviewede og mergede PR #12 og #13. Efter review: Next.js-build tilføjet i CI, audit-vurdering i SECURITY.md | Generatorkode er ikke automatisk fejlfri. Kør lint og typecheck med det samme |
| 2026-11-26 | Dag 2a: database lokalt | Compose med Postgres 18, entities, håndskrevet migration, seed, config-validering, health-endpoint, 10 e2e-tests, CI med Postgres, DATABASE.md | Agentens egen verifikation fandt 2 fejl, før de nåede review: (1) en kendt TypeORM-detalje med eksplicitte enum-navne gav et falsk skema-diff, (2) `.env` blev indlæst for sent i det byggede API. Det sidste fangede testene ikke, kun en kørsel af `dist/`. Afventer review | Test også det byggede artefakt, ikke kun testmiljøet |
| 2026-12-02 | Bookingtransaktion (rykket frem pga. Databaser 2-eksamen 12. dec) | `BookingsService` med låse elev → lektion, regler fra ADR-018, 15 e2e-tests inkl. samtidighed, afsnit i DATABASE.md | Agenten kunne kun køre typecheck, lint og Prettier i sit miljø; lint fandt en unødvendig type-assertion, som blev rettet. E2e-tests skal køres på Mac før merge | Skriv tydeligt, hvad der er verificeret, og hvad der ikke er |
| 2026-12-02 | Auth og bookingendpoints | Login med bcrypt og JWT, globale guards, `@Roles`, bookingcontroller, fejlfilter, ADR-027, 13 e2e-tests | Udvikleren kørte testene for bookingtransaktionen (25/25) og installerede auth-pakkerne. Agenten tjekkede, at pakkerne understøtter NestJS 11. Afventer test og review | Hemmeligheder genereres lokalt og valideres ved opstart |
| 2026-12-07 | Databaser 2: gennemgang af undervisningsmaterialet og implementering af alle krav | Faglig vurdering (Claude-dokument), CURRICULUM.md, roller, lektionsmodul, seed, indexanalyse, AI, MongoDB/Neo4j, migrator, deploy, demo-scripts, synopsis-disposition | Udvikleren besluttede at opfylde både projektbeskrivelse og slides, bekræftede solo og frister. Claudes miljø har hverken Docker eller npm-netværk: SQL er testet mod PostgreSQL 16 i Claudes miljø, TypeScript med typecheck og lint; resten verificeres med `scripts/verify-db-exam.sh` på Mac'en. Indexanalysen forkastede to af Claudes egne index-forslag på baggrund af målinger | Mål før du optimerer; et index, der findes, er ikke det samme som et index, der bruges |
| 2026-12-07 | Produktion og verifikation | Deploy-scripts, `verify-production.sh`, rettelser af `.env`-indlæsning og serverkontrol | Udvikleren kørte deploy og verifikation (29/29). Loggen viste, at serverkontrollen stoppede tidligt men meldte OK; årsagen (stdin) blev rettet, og kontrollen kræver nu en slutmarkør | Et grønt resultat skal kunne bevise, at alle trin faktisk kørte |
| 2026-12-07 | P0 bookingportal | Produktkrav og gap-analyse, migrationer (gear, bookinglinks, smileyevalueringer, progression i lektioner), portal for elev, kørelærer og admin | Udvikleren traf alle forretningsbeslutninger (90 min, 08–17, gear, identitet, afgrænsning P0/P1/P2) og afprøvede portalen. Lokal verifikation fandt fire fejl (genkørbar migration, forældede Neo4j-relationer, en testfixture, MongoDB-mount), alle rettet ved roden uden at svække tests | Udviklingsdata kan skjule fejl, som kun en genopbygning afslører |
| 2026-12-08 | Afslutning af Databaser 2-versionen | Gennemgang mod kravmatrixen og KEA-kataloget, pagination af elevlisten (DB19), portaltjek i produktionsverifikationen, eksamensguide, demo-script 07, script til skift af demo-adgangskode, oprydning i dokumentationen (fælles DEVELOPMENT.md) | Udvikleren stoppede ny funktionalitet og bad om evidens for hvert krav; DB22 må først markeres opfyldt efter reel produktionsverifikation | Skeln mellem implementeret, testet, dokumenteret og verificeret |
