# 02 – Sitemap for web og mobil

> Udledt af ruterne i koden 17.12.2026 (Next.js App Router og Expo Router: filnavn = rute). Retrospektiv dokumentation.

## Webportal (`apps/web/src/app`, 19 sider)

```mermaid
flowchart TD
  root["/ Elevlogin"] --> elev["/elev Overblik"]
  personale["/personale Medarbejderlogin"] --> kor["/korelaerer Overblik"]
  personale --> admin["/admin Overblik"]

  elev --> etider["/elev/tider Mine bookinger"]
  elev --> ebook["/elev/book Book køretid"]
  elev --> eteori["/elev/teori Book teori"]
  elev --> eudv["/elev/udvikling Min udvikling"]

  kor --> kkal["/korelaerer/kalender Kalender"]
  kor --> kopret["/korelaerer/opret Opret køretid"]
  kor --> kelever["/korelaerer/elever Mine elever"]
  kor --> kfind["/korelaerer/find-elev Find elev"]
  kelever --> kprofil["/korelaerer/elever/[id] Elevprofil"]
  kfind --> kprofil

  admin --> akal["/admin/kalender Alle kalendere"]
  admin --> aelever["/admin/elever Elever + AI-opsummering"]
  aelever --> aprofil["/admin/elever/[id] Elevprofil"]
  admin --> ateori["/admin/teorihold Teorihold"]
  admin --> avurd["/admin/vurdering Vurderingsområder"]
```

| Rute | Rolle | Indhold |
| --- | --- | --- |
| `/` | Alle | Elevlogin (husker `?korelaerer=<slug>` fra bookinglinket) |
| `/personale` | Kørelærer, admin | Medarbejderlogin |
| `/elev` | Elev | Næste aktivitet, fremskridt, genveje |
| `/elev/tider` | Elev | Mine bookinger: kørsel og teori, Kommende/Tidligere/Afbestilte |
| `/elev/book` | Elev | Ledige køretider med filtre |
| `/elev/teori` | Elev | Teorihold |
| `/elev/udvikling` | Elev | Evalueringer og udvikling |
| `/korelaerer` | Kørelærer | Dagens lektioner og næste elev |
| `/korelaerer/kalender` | Kørelærer | Ugekalender, fremmøde, aflysning, noter, evaluering |
| `/korelaerer/opret` | Kørelærer | Opret ledig tid, evt. direkte til en elev |
| `/korelaerer/elever`, `/korelaerer/find-elev` | Kørelærer | Mine elever; søgning på navn, e-mail, telefon |
| `/korelaerer/elever/[id]` | Kørelærer | Elevprofil |
| `/admin`, `/admin/kalender` | Admin | Nøgletal; alle kalendere |
| `/admin/elever`, `/admin/elever/[id]` | Admin | Elevliste med AI-opsummering; elevprofil |
| `/admin/teorihold`, `/admin/vurdering` | Admin | Teorihold med kapacitet; vurderingsområder |

## Mobilapp (`apps/mobile/src/app`, 13 skærme)

```mermaid
flowchart TD
  login["login.tsx (Elev | Medarbejder)"] --> tabs{"Rolle"}
  tabs -->|elev| t1["Tider: (tider)/index"]
  t1 --> t1d["tid/[id] Bookingdetaljer"]
  t1 --> t1t["teori Book teori"]
  tabs -->|elev| t2["bookinger Mine bookinger"]
  tabs -->|elev| t3["fremskridt Fremskridt"]
  tabs -->|alle| t4["profil Profil og log ud"]
  tabs -->|medarbejder| s1["overblik Overblik"]
  tabs -->|medarbejder| s2["kalender/index Kalender"]
  s2 --> s2d["kalender/[id] Lektion: book til elev, redigér, aflys, fremmøde, smileys"]
  tabs -->|medarbejder| s3["opret Opret køretid"]
  tabs -->|medarbejder| s4["elever/index Elever"]
  s4 --> s4d["elever/[id] Elevprofil"]
```

Fanerne vælges med `Tabs.Protected` ud fra rollen i sessionen (`app/(tabs)/_layout.tsx`); API'et håndhæver rettighederne
uanset hvad appen viser. Appen er udrullet som web-build på https://app.demo.booking.campuskoreskole.dk og kører også i
Expo Go på iPhone.
