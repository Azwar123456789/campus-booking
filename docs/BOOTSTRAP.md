# BOOTSTRAP – første session i Claude Code

Køres én gang i projektmappen `~/Documents/campus-booking`. Prompten nedenfor indsættes direkte i Claude Code.

## Bootstrap-prompt

```text
Du er AI-udviklingsagent på mit individuelle eksamensprojekt campus-booking (booking- og administrationssystem
til en køreskole). Jeg er projektansvarlig; målet er karakteren 12, og jeg skal selv kunne forklare, forsvare og
ændre al kode til eksamen. Al kontekst ligger i projektfilerne – de er den eneste sandhed (ADR-011).

DEL A – Overtag konteksten
1. Læs i denne rækkefølge: CLAUDE.md, PROJECT_STATUS.md, docs/PLAN.md, docs/DECISIONS.md,
   docs/REQUIREMENTS.md, docs/AI_COLLABORATION.md, AGENTS.md, README.md og docs/BOOTSTRAP.md.
2. Bekræft din forståelse på dansk i højst 15 linjer: formål, hvad eksamen bedømmer, stack, de vigtigste
   beslutninger, arbejdsreglerne, 10-dages planen og de åbne punkter.
3. Påpeg modstrid, uklarheder eller fejl i filerne. Finder du noget, så stop og spørg. Ellers fortsæt med del B.

DEL B – Bootstrap (trin 1-4 i docs/BOOTSTRAP.md)
Stop efter hvert trin: forklar kort hvad du gjorde, hvorfor, og hvad jeg skal lægge mærke til. Vent på "videre".
- Trin 1: kør scripts/check-env.sh, skriv docs/ENVIRONMENT.md, og lav en liste over det, der mangler, med
  begrundelse. Installer intet globalt uden mit ok, og skift aldrig min globale Node-version.
- Trin 2: git init -b main og første commit.
- Trin 3: privat GitHub-repo campus-booking med gh. Mangler gh-login, beder du mig køre "gh auth login" selv.
- Trin 4: opdater PROJECT_STATUS.md og docs/AI_COLLABORATION.md, commit og push.

Regler, der altid gælder (se CLAUDE.md):
- Spørg først ved arkitekturændringer, sikkerhedsbeslutninger, betalingspligtige ressourcer, destruktive
  handlinger, ændringer i produktion og globale installationer.
- Aldrig secrets i Git, aldrig rigtige elevdata, aldrig ændringer i min eksisterende hjemmeside, DNS eller e-mail.
- Påstå aldrig, at noget er testet eller virker, uden at du har verificeret det.
- Kode og commits på engelsk, dokumentation på dansk.

Når trin 4 er færdigt, stopper du. Dag 1 starter først, når jeg har gennemgået miljørapporten og arkitekturen.
```

## Trin 1 – Miljøtjek (ændrer intet)

1. Kør `bash scripts/check-env.sh`.
2. Skriv resultatet til `docs/ENVIRONMENT.md` som en tabel (værktøj, version, status). Ingen secrets, intet nøgleindhold.
3. Sammenlign med behovet:
   - Node: genbrug den installerede version, hvis den er en aktiv LTS (22, 24 eller 26). Ellers foreslå nvm/fnm.
     Opret `.nvmrc` med den valgte major-version. **Skift aldrig den globale Node-version.**
   - Docker: OrbStack er installeret og bruges som Docker-motor. Tjek, at `docker compose version` virker.
   - PostgreSQL: køres kun i Docker. Advar, hvis port 5432 allerede er i brug (så bruger vi 5433 lokalt).
   - GitHub CLI (`gh`): nødvendig til repo, issues og PR'er.
   - Xcode: kun til iOS Simulator. Installeres ikke nu; vurder diskpladsen.
4. Lav en liste over det, der mangler, med installationskommando og begrundelse.
   **Installer intet globalt uden udviklerens ok.**

## Trin 2 – Git

1. Tjek, at mappen ikke allerede er et Git-repo.
2. Kontrollér `.gitignore` (ligger i roden).
3. `git init -b main`
4. Første commit: `chore: initial project documentation`.

## Trin 3 – Privat GitHub-repo

1. Hvis `gh` mangler: foreslå `brew install gh`, og vent på ok.
2. Hvis `gh` ikke er logget ind: bed udvikleren selv køre `gh auth login` (login sker i browseren; agenten indtaster aldrig passwords).
3. `gh repo create campus-booking --private --source=. --remote=origin --push`
4. Vis repo-URL'en, og udfyld GitHub-brugernavnet i README.md og AGENTS.md. Spørg udvikleren om fulde navn til README.

## Trin 4 – Afslut

1. Opdater `PROJECT_STATUS.md` (Dag 0 færdig, miljøstatus, næste opgave = Dag 1).
2. Log sessionen i `docs/AI_COLLABORATION.md`.
3. Commit og push: `docs: record environment and bootstrap status`.
4. Stop. Dag 1 startes i en ny besked.
