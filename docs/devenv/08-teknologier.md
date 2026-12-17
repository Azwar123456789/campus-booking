# 08 – Teknologivalg og alternativer

Hvert valg er begrundet i en ADR i `docs/DECISIONS.md` med de alternativer, der blev overvejet dengang. Tabellen samler dem
og tilføjer, hvad erfaringen i projektet viste.

| Område | Valgt | Alternativer (fra ADR'en) | Begrundelse | Erfaring i projektet |
| --- | --- | --- | --- | --- |
| Monorepo | npm workspaces (ADR-002) | Separate repos, Turborepo/Nx | Én lockfile, delte typer, intet ekstra værktøj | Delt pakke `@campus-booking/shared` forhindrede, at web og mobil regnede forskelligt |
| Backend | NestJS 11, modulær monolit (ADR-003) | Express, microservices | Moduler, DI, guards og pipes ud af boksen; ét lille team | Let at tilføje staff-endpoints 16.12 uden at røre bookingmotoren |
| Database | PostgreSQL 18 + TypeORM (ADR-004, 021) | MongoDB, Neo4j (implementeret til sammenligning, ADR-032) | Transaktioner, constraints, EXCLUDE | Reglerne holdt under samtidighedstests |
| Web | Next.js 16 App Router, Tailwind (ADR-012) | Kun server components; CSS Modules | Eksamenskrav; hurtig UI | `cacheComponents` krævede `<Suspense>`; fanget af CI |
| Datahentning | `fetch` + egen `useApi` (ADR-037) | TanStack Query (ADR-012) | Mindre at forklare uden konkret behov | Tilstrækkeligt; ingen cachingproblemer |
| Mobil | Expo SDK 58 + Expo Router (ADR-010, 013) | Bare React Native, Flutter, TestFlight | Expo Go og web-build uden Xcode og Apple-konto | Web-buildet gjorde appen tilgængelig for censor; Safari-særheder skulle håndteres |
| Auth | JWT (60 min) + bcrypt, Passport (ADR-005, 017) | Sessions med cookies, argon2 | Stateless API til to klienter | Enkelt i både app og portal |
| Reverse proxy | Caddy (ADR-034) | Nginx + Certbot (ADR-008/025), Traefik | Automatiske certifikater, kort konfiguration | Demo tilføjet med en ekstra Caddyfile uden at ændre produktionens |
| Hosting | Hetzner VPS + Docker Compose (ADR-008, 026) | Managed DB/PaaS, Kubernetes | Pris, kontrol, læring; k8s overdimensioneret | 4 GB RAM rakte til produktion og demo |
| Registry og CI/CD | GHCR + GitHub Actions (ADR-024) | Docker Hub, GitLab CI | Samme sted som koden; private images; kortlivede tokens | Docker Hubs rate limit ramte CI; spejl af baseimages |
| Kvalitet | Prettier, ESLint pr. app, TypeScript strict (ADR-020) | Én fælles ESLint-konfiguration | Hver platform har sine regler | Lokale tjek fangede ikke alt (`next build`) |
| Test | Jest + Supertest mod rigtig DB, `node --test` (ADR-019) | Testcontainers, Vitest | Standard i NestJS; ægte constraints | Samtidighedsfejl kan kun bevises mod en rigtig DB |
| Lokalt Docker | OrbStack via projekt-context (`ENVIRONMENT.md`) | Docker Desktop | Påvirker ikke andre projekter på Mac'en | Scripts sætter `DOCKER_CONTEXT=orbstack` |
| AI i produktet | Udbyder via interface: fake, Ollama, OpenAI (ADR-030) | Fast udbyder | Lokal model gratis og uden datadeling | Slået fra på serveren |
