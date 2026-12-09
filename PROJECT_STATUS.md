# PROJECT_STATUS

_Sidst opdateret: 2026-12-08 aften. Den tekniske del af Databaser 2 er afsluttet og verificeret i produktion._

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
| 2026-12-08 13:35 | `verify-db-exam.sh` på den endelige branch (pagination, demo 07, password-rotation), `next build` | 16/16 OK, 17/17 statiske sider; CI grøn; PR #19 merget |
| 2026-12-08 12:44 UTC | Backup og gendannelsestest på serveren før deploy | `RESTORE TEST OK` (164/2374/2132/185); kopi på udviklerens Mac |
| 2026-12-08 ca. 13.54 | Demo-adgangskode skiftet i produktionen; ny `JWT_SECRET` | 164 demo-brugere opdateret i én transaktion; gammelt password 401, nyt 200 |
| 2026-12-08 | Deploy af 6bbe7c5 (Actions-run 48065134258) | Grøn; deployets backup kopieret til Mac med ens SHA-256 |
| 2026-12-08 13:06 UTC | `verify-production.sh` med gammelt password sat | 30/30 API-tjek (inkl. gammelt password afvist), portal (DNS, HTTPS, certifikat, `/api` på samme origin), porte 3000/5432/27017/7474/7687 lukkede, `SERVER CHECK COMPLETE`, `PRODUCTION VERIFIED`. Token fra før deploy afvist (401). DB22 opfyldt |
| 2026-12-08 17:29 UTC | `JWT_SECRET` i container mod `api.env` (SHA-256, skrivebeskyttet) | MATCH; container oprettet 13:01:59 UTC efter ændringen 12:54:18 UTC |
| 2026-12-08 17:29 UTC | Cron for daglig backup (03.15, 14 dages opbevaring) og ugentlig gendannelsestest (søndag 04.00) installeret; manuel kørsel | `RESTORE TEST OK` (164/2374/2133/185) |
| 2026-12-09 03:15 UTC | Første automatiske backup via cron | `campus_booking-20261209T031501Z.dump` (236 KB). Den ugentlige automatiske gendannelsestest (søndag 04.00) er endnu ikke verificeret |

Fejl fundet og rettet ved roden under verifikationerne (ingen tests eller constraints svækket): typefejl i migratoren,
rækkefølgen for oprydning i migratoren (E11000), pool større end rollens forbindelsesgrænse, stikprøve der talte dokumenter,
`.env` læst som shell-kode i deploy-scripts, serverkontrollens stdin, ikke-genkørbar funktion i en migration, forældede
Neo4j-relationer ved genbrugte id'er, en MongoDB-bind-mount af én fil og en testfixture uden gear.

**Produktion efter deploy (serverkontrollen 8.12):** PostgreSQL 18.7, alle fire migrationer kørt, logins uden superuser
(`campus_app` max 30, `campus_migrator` og `campus_readonly` max 10). Data: 164 brugere, 2.374 lektioner, 2.133 bookinger
(472 booket, 108 aflyst, 1.470 gennemført, 83 udeblevet), 185 AI-opsummeringer. Migrator Postgres → MongoDB/Neo4j på 4,5 s,
11/11 valideringer OK. Ressourcer: RAM 1.415 af 3.814 MiB brugt, swap 0, disk 12 % (64 GB ledigt); største container Neo4j
(ca. 500 MiB).

## Data (lokalt med dags dato, produktion seeded 7.12)

Seed (deterministisk, kun fiktive personer): 164 brugere (2 admins, 12 kørelærere, 150 elever), ca. 1.870 lektioner
(køretimer à 90 min), ca. 1.800 bookinger, ca. 185 syntetiske AI-opsummeringer, ca. 810 evalueringer med ca. 4.000
smileys, 5 vurderingsområder (referencedata fra migrationen). Produktionen blev seeded før 90-minutters-ændringen og har
derfor 45-minutters køretimer (2.374 lektioner, 2.131 bookinger); begge dele er gyldige data.

## Åbne punkter før eksamen

1. Kontrollér den første automatiske gendannelsestest efter søndag 13.12 kl. 04.00 UTC (`tail -5 /opt/campus-booking/backups/cron.log`).
2. Synopsis (udvikleren skriver, `docs/SYNOPSIS_OUTLINE.md`), tag `synopsis-2026-12-10` ved aflevering.
3. Øv demonstrationerne i `docs/sql/demo/00-README.md` og spørgsmålene i `docs/EXAM_GUIDE.md`.

## Efter Databaser 2

Full-stack-delen fortsætter med P1 i `docs/PRODUCT_REQUIREMENTS.md` (modulplan som demonstration, lovpakker, teorihold med
fremmøde, e-mail fra info@campuskoreskole.dk, registrering pr. modul, AI-feedback) og mobilappen.
