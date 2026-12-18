# apps/mobile – mobilapp (Expo SDK 58, React Native)

Appen for elever og kørelærere. Expo Router: filnavn = skærm, `_layout.tsx` = navigator.

| Mappe | Indhold |
| --- | --- |
| `src/app/login.tsx` | Login med valg af Elev eller Medarbejder |
| `src/app/(tabs)` | Fanerne. Elev: Tider, Mine bookinger, Fremskridt, Profil. Medarbejder: Overblik, Kalender, Opret, Elever, Profil |
| `src/components` | Kort, knapper, filtre, succesdialog; `staff/` til kørelærerens skærme |
| `src/lib` | API-klient, session, token-lager (SecureStore på telefon, sessionStorage på web), `useApi` |

Kør med Expo Go eller i browseren; web-buildet er udrullet på https://app.demo.booking.campuskoreskole.dk. Opsætning:
se [rodens README](../../README.md) og [`AGENTS.md`](AGENTS.md).
