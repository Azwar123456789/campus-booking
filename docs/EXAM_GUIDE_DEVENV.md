# EXAM_GUIDE_DEVENV – Development Environments

Mundtlig eksamen: højst 10 min præsentation, 15 min eksamination, 5 min votering. Grundlaget er rapporten (afleveres
5.1.2027) og projektet. Materialet til rapporten ligger i [`devenv/`](devenv/README.md).

## Præsentation på 10 minutter (forslag)

| Min | Emne | Vis |
| --- | --- | --- |
| 1 | Produktet og kravene: tre roller, MoSCoW, user stories (retrospektivt) | `devenv/01-krav.md` |
| 1,5 | Arkitektur: C4 niveau 2 (produktion og demo), sitemap | `ARCHITECTURE.md`, `devenv/02-sitemap.md`, `devenv/03-arkitektur.md` |
| 1,5 | Git: grene, tags, hvorfor en langlivet branch; sammenligning med GitHub Flow og trunk-based | `devenv/04-proces-og-git.md` |
| 2 | Containere og deployment: Compose lokalt, multi-stage images, GHCR, Hetzner, Caddy, rollback V6 → V5 → V7 | `devenv/06-containere.md`, `devenv/05-kvalitet-test-ci.md` |
| 2 | Kvalitet: teststrategi, CI-trinene, et konkret fund (Next.js Suspense eller Docker Hub) | `devenv/05-kvalitet-test-ci.md` |
| 1 | Sikkerhed: forsvar i lag, risikotabel, ærlige mangler | `devenv/07-sikkerhed.md` |
| 1 | AI: proces, én positiv og én negativ erfaring | `devenv/09-ai-refleksion.md` |

## Kommandoer, du skal kunne forklare og vise

| Område | Kommando | Hvad den gør |
| --- | --- | --- |
| Git | `git log --oneline --graph --all`, `git tag`, `git switch -c fix/x` | Historik, versioner, ny branch |
| Lokalt miljø | `npm install`, `npm run db:up`, `npm run db:migrate && npm run db:seed` | Afhængigheder, Postgres i Docker, skema og data |
| Kvalitet | `npm run check`, `npm run build -w @campus-booking/web` | Samme som CI; produktionsbuild |
| Docker | `docker compose -f infra/docker-compose.yml ps`, `docker compose logs -f db` | Containere og logs |
| Server (Linux) | `ssh deploy@<server>`, `docker ps`, `free -h`, `df -h`, `ufw status` | Tilstand på VPS'en (kun læsende) |
| CI | `gh run list`, `gh run view <id> --log-failed` | Se og fejlsøge kørsler |
| Udrulning | `DEMO_TAG=demo-… bash scripts/demo-deploy.sh` | Demoen; rollback med et tidligere tag |

## Spørgsmål, eksaminator kan stille

| Spørgsmål | Kort svar og kilde |
| --- | --- |
| Hvorfor Docker til databasen lokalt, men ikke til API'et? | Hot reload og hurtig udvikling; samme Postgres-version overalt (ADR-021, `ENVIRONMENT.md`) |
| Hvad er forskellen på et image og en container? Hvorfor multi-stage? | Mindre images uden udviklingsværktøjer og kildekode (`apps/api/Dockerfile`) |
| Hvordan holdes hemmeligheder ude af Git og images? | `.env` på serveren (`chmod 600`), GitHub Secrets, `.env.example` (`SECURITY.md`) |
| Hvordan virker HTTPS hos jer? | Caddy henter Let's Encrypt-certifikater; HSTS (ADR-034) |
| Hvad sker der ved en udrulning, og hvordan ruller I tilbage? | Backup → pull → roller → migrationer → start; tidligere tag (`devenv/05-kvalitet-test-ci.md`) |
| Hvorfor fejlede CI 16.12, og hvordan fandt du ud af det? | Docker Hub (login/429); loggen viste fejl før koden kørte |
| Hvad er fordele og ulemper ved jeres branching? | `devenv/04-proces-og-git.md` |
| Hvorfor e2e-tests mod en rigtig database? | Constraints og låse kan ikke mockes (ADR-019) |
| Hvordan er serveren hærdet? | Nøgle-login, ingen root, UFW, cloud-firewall, automatiske opdateringer (ADR-023) |
| Hvad ville du forbedre? | Rate limiting, audit-log, `npm audit` i CI, UI-tests, mindre PR'er, Kanban |
| Hvordan brugte du AI, og hvor gik det galt? | `devenv/09-ai-refleksion.md` |
