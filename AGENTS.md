# AGENTS.md

Instruktioner til alle AI-kodeagenter (Claude Code, Codex, Cursor, Copilot m.fl.).

**Den fulde vejledning står i [`CLAUDE.md`](./CLAUDE.md).** Læs den før du ændrer noget.

Kort version:

1. Læs `PROJECT_STATUS.md` og `docs/DECISIONS.md` ved sessionens start.
2. Arbejd i en feature branch, med små commits (Conventional Commits) og en PR til review.
3. `lint`, `typecheck` og `test` skal være grønne, før du beder om review.
4. Ingen secrets, ingen rigtige persondata, ingen destruktive handlinger uden udviklerens godkendelse.
5. Forklar hvad, hvorfor og hvordan efter hver større ændring. Udvikleren skal kunne forsvare koden til eksamen.
6. Opdater `PROJECT_STATUS.md` ved sessionens afslutning.

## Opsætning af en agent på projektet

```bash
git clone git@github.com:<github-brugernavn>/campus-booking.git
cd campus-booking
claude            # Claude Code læser CLAUDE.md automatisk
```

Første prompt i en ny session: *"Læs CLAUDE.md og PROJECT_STATUS.md, opsummer status og foreslå næste opgave."*
