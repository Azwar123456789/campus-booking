# Development Environments – materiale til rapporten

Rapporten (10–15 normalsider) afleveres 5.1.2027. Filerne her er **materiale**, ikke rapporten: fakta, tabeller og
diagrammer fra projektet, som rapporten kan bygge på og henvise til. Rapportens tekst skrives af den studerende.

**Retrospektiv dokumentation.** User stories, acceptkriterier, SRS, sitemap og sporbarhed er skrevet **17.12.2026, efter
implementeringen**, ud fra den kode, de tests og de beslutninger, der findes. De beskriver systemet, som det er, og må ikke
præsenteres som noget, der blev skrevet før udviklingen. Der er ikke opfundet sprints, Kanban-tavler eller andre
aktiviteter; den faktisk brugte proces står i [`04-proces-og-git.md`](04-proces-og-git.md).

| Fil | Rapportemne (eksamensbeskrivelsen) |
| --- | --- |
| [`01-krav.md`](01-krav.md) | 1. Agile metoder: SRS, eksisterende MoSCoW, user stories med acceptkriterier, sporbarhed til tests |
| [`02-sitemap.md`](02-sitemap.md) | 3. Arkitektur: sitemap for web og mobil |
| [`03-arkitektur.md`](03-arkitektur.md) | 3. Arkitektur: C4, ADR-metoden, hvor diagrammerne står |
| [`04-proces-og-git.md`](04-proces-og-git.md) | 1 og 2. Den faktiske proces, projektstyring, branching-strategi, sammenligning med GitHub Flow og trunk-based |
| [`05-kvalitet-test-ci.md`](05-kvalitet-test-ci.md) | 5. Teststrategi, linting, CI/CD og deployment-processen |
| [`06-containere.md`](06-containere.md) | 4. Docker, Dockerfiles og Docker Compose i udvikling og drift |
| [`07-sikkerhed.md`](07-sikkerhed.md) | 6. Risikotabel og sikkerhedsforanstaltninger |
| [`08-teknologier.md`](08-teknologier.md) | Teknologivalg og alternativer |
| [`09-ai-refleksion.md`](09-ai-refleksion.md) | 7. AI-værktøjer: proces, prompts, positive og negative erfaringer |

**Produktgrundlag og prototype.** Eksamensbeskrivelsen kræver en high-fidelity prototype, men nævner ikke Figma. Den
fungerende applikation (webportal, mobilapp og API, udrullet som Demo V7) bruges som produktgrundlag. Der er ikke lavet en
separat Figma-prototype; det gøres kun, hvis underviseren kræver det.

**Kilder i repoet, der allerede dækker meget:** `docs/PLAN.md`, `docs/PRODUCT_REQUIREMENTS.md`, `docs/REQUIREMENTS.md`,
`docs/ARCHITECTURE.md`, `docs/DECISIONS.md` (39 ADR'er), `docs/DEPLOYMENT.md`, `docs/MOBILE_DEPLOYMENT.md`,
`docs/SECURITY.md`, `docs/AI_COLLABORATION.md`, `docs/ENVIRONMENT.md`, `PROJECT_STATUS.md` og logs i `.verify/` (ikke i Git).
