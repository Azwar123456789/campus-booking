# apps/web – webportal (Next.js 16)

Portalen for elever, kørelærere og administratorer. App Router med én mappe pr. rolle: `src/app/elev`,
`src/app/korelaerer` og `src/app/admin`; login på `/` (elev) og `/personale` (medarbejdere).

| Mappe | Indhold |
| --- | --- |
| `src/app` | Sider (filnavn = rute) og layouts pr. rolle |
| `src/components` | Fælles komponenter: `portal-shell`, kalendere, bookinglister, formularer, succesdialog |
| `src/lib` | API-klient (`api.ts`), session, datoformat, ugeberegning (med unit-test) |

Typer og fælles regler kommer fra `@campus-booking/shared`. Start og test: se [rodens README](../../README.md).
