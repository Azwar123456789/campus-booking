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

## Log

| Dato | Opgave | Hvad AI lavede | Hvad blev rettet/afvist ved review | Lært |
| --- | --- | --- | --- | --- |
| 2026-11-25 | Analyse og projektplan | Kravanalyse, requirements matrix, arkitektur, ER-udkast, 10-dages plan | Udvikleren valgte bcrypt frem for argon2, projektnavn `campus-booking`, NestJS 11 | Eksamen bedømmer forståelse og struktur |
| 2026-11-25 | Projektmappe | CLAUDE.md, AGENTS.md, README-skabelon, DECISIONS, check-env-script | – | – |
| 2026-11-25 | Fælles kontekst | PLAN.md, ADR-011, samlet bootstrap-prompt, så Claude-appen og Claude Code bruger samme filer | Udvikleren besluttede domæne, fravalg af TestFlight, CX23 som udgangspunkt | Kontekst skal bo i repoet, ikke i en chat |
