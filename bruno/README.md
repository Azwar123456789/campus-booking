# Bruno-samling til Campus Booking API

Elevens flow mod det lokale API i den rækkefølge, appen bruger det: log ind, find ledige tider, book, se bookinger,
afbestil og se fremskridt, plus tre fejlscenarier. Formatet er Brunos OpenCollection YAML (`opencollection.yml`).

**Opsætning**

1. Start API'et lokalt (`npm run db:up`, `npm run dev:api`).
2. Kopiér `bruno/.env.example` til `bruno/.env` og udfyld en elev fra de lokale seed-data. `.env` committes aldrig.
3. Åbn mappen `bruno/` i Bruno, vælg miljøet `local`, og kør samlingen (Run) eller én request ad gangen.

**Variabler:** `baseUrl` kommer fra miljøet. `token`, `studentId`, `lessonId` og `bookingId` sættes af scripts efter
login, ledige tider og booking, så de næste requests kan bruge dem. Login og adgangskode læses fra `.env` med
`process.env`.

| # | Request | Forventet |
| --- | --- | --- |
| 01 | `GET /health` | 200 |
| 02 | `POST /auth/login` med forkert adgangskode | 401 |
| 03 | `POST /auth/login` som elev (`portal: student`) | 200, gemmer token og elev-id |
| 04 | `GET /lessons?type=driving&onlyAvailable=true&transmission=manual` | 200, gemmer første ledige lektion |
| 05 | `POST /lessons/{lessonId}/bookings` | 201, gemmer booking-id |
| 06 | Samme booking igen | 409 (`ALREADY_BOOKED` eller `LESSON_FULL`) |
| 07 | `GET /bookings` | 200, indeholder bookingen |
| 08 | `POST /bookings/{bookingId}/cancellation` | 200, status `cancelled` |
| 09 | `GET /students/{studentId}/progress` | 200 |
| 10 | `GET /bookings` uden token | 401 |

Kør mod de lokale data. Bookingen i 05 afbestilles i 08, men en tid, der starter om under 24 timer, kan ikke afbestilles
(409 `CANCELLATION_TOO_LATE`); script 04 vælger derfor en tid mindst 25 timer frem. Har eleven allerede tre kommende
køretimer, afviser 05 med 409 `MAX_ACTIVE_DRIVING`: vælg en anden elev eller nulstil med `npm run db:seed`.
