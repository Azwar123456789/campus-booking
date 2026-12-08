# PROJECT_STATUS

_Sidst opdateret: 2026-12-08. Databaser 2-versionen er færdigudviklet; der laves kun fejlrettelser til eksamen._

## Overblik

| | |
| --- | --- |
| Databaser 2 (KEA 9941202) | Synopsis 10.12, mundtlig eksamen 12.12. Kravmatrix med evidens: `docs/REQUIREMENTS.md` |
| Full-stack med AI | Aflevering 18.12. Fortsætter på samme kodebase efter Databaser 2 (`docs/PRODUCT_REQUIREMENTS.md`, P1/P2) |
| Produktion | Hetzner CPX22, Helsinki. https://booking.campuskoreskole.dk og https://api.booking.campuskoreskole.dk |
| Tags | `exam-verified-2026-12-07` (første verificerede version, f7f7cbe). Afleveret version: `synopsis-2026-12-10` (sættes ved aflevering) |
| Eksamensforberedelse | `docs/EXAM_GUIDE.md`, `docs/sql/demo/`, `docs/SYNOPSIS_OUTLINE.md` |

## Verifikation

| Hvornår | Hvad | Resultat |
| --- | --- | --- |
| 2026-12-07 18:06 | `verify-db-exam.sh` (main før produktfasen) | 15/15 OK |
| 2026-12-07 | Første deploy (PR #18, Actions-run 47891956191), `verify-production.sh` | 29/29 API-tjek, `PRODUCTION VERIFIED`; migrator 11/11 på 8 s; RAM 1.237/3.814 MiB, disk 12 %, swap 0 |
| 2026-12-07 | Gennemgang af produktionsloggen | Serverkontrollen var stoppet efter første `psql` og havde alligevel meldt OK (stdin-fejl). Rettet; kontrollen kræver nu `SERVER CHECK COMPLETE` |
| 2026-12-07 23:59 | `verify-db-exam.sh` på `feat/p0-portal` + `next build` + manuel afprøvning af portalen | 16/16 OK, build uden fejl |
| 2026-12-08 | Pagination af `/api/admin/students` (DB19), dokumentation, demo-script 07, password-rotation | Typecheck, lint og format grønne; SQL afprøvet mod PostgreSQL. **Afventer** `verify-db-exam.sh` |
| Efter deploy | `verify-production.sh` inkl. portal og serverkontrol | **Afventer.** DB22 markeres først som opfyldt, når både `SERVER CHECK COMPLETE` og `PRODUCTION VERIFIED` foreligger |

Fejl fundet og rettet ved roden under verifikationerne (ingen tests eller constraints svækket): typefejl i migratoren,
rækkefølgen for oprydning i migratoren (E11000), pool større end rollens forbindelsesgrænse, stikprøve der talte dokumenter,
`.env` læst som shell-kode i deploy-scripts, serverkontrollens stdin, ikke-genkørbar funktion i en migration, forældede
Neo4j-relationer ved genbrugte id'er, en MongoDB-bind-mount af én fil og en testfixture uden gear.

## Data (lokalt med dags dato, produktion seeded 7.12)

Seed (deterministisk, kun fiktive personer): 164 brugere (2 admins, 12 kørelærere, 150 elever), ca. 1.870 lektioner
(køretimer à 90 min), ca. 1.800 bookinger, ca. 185 syntetiske AI-opsummeringer, ca. 810 evalueringer med ca. 4.000
smileys, 5 vurderingsområder (referencedata fra migrationen). Produktionen blev seeded før 90-minutters-ændringen og har
derfor 45-minutters køretimer (2.374 lektioner, 2.131 bookinger); begge dele er gyldige data.

## Åbne punkter før eksamen

1. Kør `verify-db-exam.sh` igen, push, PR, CI, merge og deploy (`docs/DEPLOYMENT.md`).
2. Skift demo-adgangskoden lokalt og på serveren, efter deploy (`docs/SECURITY.md`, afsnit *Demo-adgangskode*).
3. `verify-production.sh` med serverkontrol; derefter DB22 → opfyldt i `docs/REQUIREMENTS.md`.
4. Synopsis (udvikleren skriver, `docs/SYNOPSIS_OUTLINE.md`), tag `synopsis-2026-12-10` ved aflevering.
5. Øv demonstrationerne i `docs/sql/demo/00-README.md` og spørgsmålene i `docs/EXAM_GUIDE.md`.

## Efter Databaser 2

Full-stack-delen fortsætter med P1 i `docs/PRODUCT_REQUIREMENTS.md` (modulplan som demonstration, lovpakker, teorihold med
fremmøde, e-mail fra info@campuskoreskole.dk, registrering pr. modul, AI-feedback) og mobilappen.
