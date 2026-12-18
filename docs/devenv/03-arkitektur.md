# 03 – Arkitektur: C4 og beslutninger

C4-diagrammerne niveau 1–3 står i [`../ARCHITECTURE.md`](../ARCHITECTURE.md) (systemkontekst, containere i produktionen,
komponenter i API'et) sammen med bookingsekvens, bookingtilstande og mobilappens navigation. Denne fil supplerer med
demomiljøet, som Full-stack-versionen kører i, og med hvordan beslutninger er dokumenteret.

## C4 niveau 2: demomiljøet (Full-stack-versionen, ADR-038)

```mermaid
flowchart TB
  subgraph clients[Klienter]
    browser[Browser: portal<br/>demo.booking.campuskoreskole.dk]
    phone[Telefon/computer: mobilappens web-build<br/>app.demo.booking.campuskoreskole.dk]
    expogo[Expo Go på iPhone<br/>samme kode, lokal udvikling]
  end
  subgraph hetzner[Hetzner CPX22 · Ubuntu 24.04 · Docker]
    caddy[Produktionens Caddy<br/>TLS, routing pr. domæne]
    subgraph prod[Compose-projekt campus-booking · Databaser 2-produktion]
      papi[api] --- pdb[(PostgreSQL 18)]
      pweb[web]
    end
    subgraph demo[Compose-projekt campus-demo · isoleret]
      dweb[demo-web<br/>Next.js]
      dapp[demo-app<br/>Caddy med statiske filer]
      dapi[demo-api<br/>NestJS]
      ddb[(demo-db<br/>PostgreSQL 18)]
    end
  end
  browser --> caddy
  phone --> caddy
  caddy --> pweb
  caddy --> papi
  caddy -- "netværket campus-demo-edge" --> dweb
  caddy --> dapp
  caddy --> dapi
  dapi --> ddb
```

Demoen har egen database, egne databaselogins, egen JWT-hemmelighed og egne images med `demo-*`-tags (aldrig `latest`).
`06-demo.sh preflight` afviser en udrulning, hvis demoen genbruger produktionens JWT-hemmelighed eller databasepassword.

## C4 niveau 3: komponenter i API'et

Se `ARCHITECTURE.md`, "Niveau 3". Kort: `controller` (HTTP, DTO-validering) → `service` (regler, transaktioner) →
`repository`/SQL → PostgreSQL. Globale guards (`JwtAuthGuard`, `RolesGuard`) ligger før alle controllers.

## Beslutninger som ADR'er

39 Architecture Decision Records i [`../DECISIONS.md`](../DECISIONS.md), hver med kontekst, beslutning, alternativer og
konsekvenser. En beslutning ændres kun med en ny ADR, og den gamle markeres. Eksempler på ændrede beslutninger:

| Oprindelig | Ændret af | Hvorfor |
| --- | --- | --- |
| ADR-008/025: Nginx + Certbot | ADR-034: Caddy | Automatiske certifikater, færre dele |
| ADR-026: CX23 i Falkenstein | Samme ADR, opdatering 7.12: CPX22 i Helsinki | CX23 ikke tilgængelig |
| ADR-012: TanStack Query | Aldrig indført (noteret 17.12) | Intet konkret behov; `fetch` + egen hook |
| ADR-039: gentagelse af tider | Fjernet 16.12 (note i ADR-039) | Ikke nødvendigt; mindre at vedligeholde |
