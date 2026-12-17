# 09 – AI-værktøjer: proces, prompts og kritisk refleksion

Kilder: `docs/AI_COLLABORATION.md` (log over hvem der gjorde hvad, fra 25.11), `CLAUDE.md` og `AGENTS.md` (faste regler for
agenten), `docs/BOOTSTRAP.md` (den første prompt) og udviklerens egne prompts i Claude-chatten. Prompts fra chatten ligger
ikke i repoet; uddrag nedenfor er udviklerens egne formuleringer og bør i rapporten citeres fra chatten selv.

## Værktøjer

| Værktøj | Brug |
| --- | --- |
| Claude (chat) | Analyse, planlægning, arkitektur, eksamenstræning; i Full-stack-fasen også kode via en forbindelse til Mac'en |
| Claude Code (terminal) | Implementering efter `CLAUDE.md` i de første faser |
| Ollama + Continue | Opsat lokalt (mapperne findes på Mac'en); brugen er ikke dokumenteret |
| ChatGPT | Brugt af udvikleren til en uafhængig gennemgang af eksamensaudit'en 17.12 |

## Hvordan AI blev styret

- **Faste regler i repoet** (`CLAUDE.md`): korte Conventional Commits, ingen AI-attribution i commits, historik og tags
  ændres aldrig, produktion kun med godkendelse, forklaring på dansk, ingen svækkelse af tests for at få grøn CI.
- **Skriftlige krav med rammer**, fx 16.12 kl. 21.00: en liste over funktioner, hvad der skulle fjernes, designkrav,
  verifikation og begrænsninger ("Kun feat/fullstack-ai", "Undgå nye migrationer"), og hvordan arbejdet skulle afsluttes.
- **Stop og godkendelse** før hver udrulning og hver serverændring; feature freeze 16.12 kl. 21.38.
- **Verifikation uden for AI'en:** udvikleren kørte `npm run check`, `next build` og testede på iPhone; GitHub CI kørte på
  hver push. AI'ens eget miljø kunne ikke køre alt (ingen Docker, ingen e2e), og det blev skrevet eksplicit.

## Positive erfaringer (dokumenterede)

| Eksempel | Hvorfor det virkede |
| --- | --- |
| Rodårsag i Expo Routers kildekode (9.12): indhold skjult under iOS 26's gennemsigtige header | AI'en læste bibliotekets kode i stedet for at gætte med faste afstande |
| Docker Hub-fejl (16.12): læste CI-loggen og så, at fejlen lå før koden | Rodårsagen blev fundet, før noget blev ændret |
| SSH-fejlen (16.12): forklarede hvorfor scriptet prøvede `init`, og rettede den egentlige fejl | Fejlen blev rettet ved roden og testet med en simuleret SSH-fejl |
| Store, ensartede opgaver: e2e-tests, dokumentation, ADR'er, kravmatrix | Meget arbejde på kort tid med høj konsistens |
| Audit 17.12: krydstjek af 37 routes mod controllerne og en `npm audit`-påstand, der ikke passede | Fandt modsigelser i dokumentationen |

## Negative erfaringer (dokumenterede)

| Eksempel | Hvad gik galt | Hvordan det blev fanget |
| --- | --- | --- |
| Agentens påstand om, at Claude Code manglede (25.11) | Forkert; PATH var forældet i agentens shell | Udvikleren undersøgte det |
| Fejl i AI'ens måleværktøj (9.12) | To fejl i perf-scriptet | Udviklerens krav om genmåling og præcise tal |
| `next build`-fejlen (16.12) | AI'en kunne kun køre typecheck og lint og overså en Next.js-regel | GitHub CI |
| e2e 400/403 (16.12) | En ændring brød en eksisterende testkontrakt | Udviklerens lokale e2e |
| Safari-fanerne (16.12) | AI'ens første rettelse kunne ikke ses på en rigtig iPhone og gjorde fejlen værre | Udviklerens iPhone; rollback |
| Første forslag til Docker Hub-fejlen (16.12) | "Kør igen" løste ikke en vedvarende rate limit | Ny kørsel fejlede igen |
| Kommando med forkortet commit-hash (16.12) | Ventesløjfe, der aldrig sluttede | Udvikleren afbrød; ny kommando |

## Refleksion til rapporten

- AI er hurtigst, hvor resultatet kan verificeres automatisk (tests, typer, CI). Hvor det ikke kan (UI på en rigtig
  telefon, en servers tilstand), er menneskelig test uundværlig.
- De faste regler i repoet og kravet om godkendelse før produktion forhindrede de alvorligste fejl: intet ramte
  produktionen eller Databaser 2-versionen.
- Processen i `AI_COLLABORATION.md` (issue → branch → prompt) blev kun fulgt i starten; senere kom opgaverne som chat-prompts.
  Det var hurtigere, men gav mindre sporbarhed end issues.
- Påstande skal kunne bevises: en "grøn" kontrol, der ikke kørte til ende (serverkontrollen 7.12), og en dokumentation, der
  beskrev et CI-trin, som ikke fandtes (17.12), viser, at også AI-skrevet dokumentation skal kontrolleres.
