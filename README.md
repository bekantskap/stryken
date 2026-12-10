# Edge

Analysverktyg för Stryktipset och Europatipset. Se [prd-edge.md](prd-edge.md) för produktbeskrivning och matematik.

**Status:** användbar som analysverktyg för Stryktipset.

**Ingen edge påvisad.** Backtesten (PRD §12) gav trimmad ROI −94 till −98 % vid alla testade trösklar. Systemgeneratorn byggs därför inte. Appen visar var marknaden och folket skiljer sig — inte att det går att tjäna pengar på det.

## Varför fas 0 först

Live-fälten `odds`, `favouriteOdds`, `fund` och streckrörelsen **nollställs när en omgång avgörs** och kan aldrig hämtas i efterhand. Varje omgång utan capture är permanent förlorad data. Daemonen körs därför innan något annat byggs.

Allt annat kan vänta: Svenska Spels arkiv har 801 färdiga omgångar (Stryktipset från dec 2021, Europatipset från apr 2021) med öppningsodds, slutstreck, facit och verkliga utdelningstabeller, och de går ingenstans.

## Kom igång

```bash
npm install
cp .env.example .env          # fyll i DATABASE_URL från Neon
npm run db:push               # skapa tabellerna
npm run capture               # hämta aktuell omgång
npm run analyse               # ← värdetabellen
```

## Webbgränssnitt

```bash
npm run dev        # http://localhost:3000
```

Dropdowns för omgång och systemstorlek, värdetabell med färgkodade värdekvoter, systemförslag med markerade garderingar, och rörelsevarningar. Klicka på 1/X/2 i systemkolumnen för att ändra tipset — träffchans, kostnad och utdelning vid 13 rätt räknas om och jämförs mot förslaget. Samma siffror som CLI:t — båda använder `src/lib/draw-view.ts`.

**Deploy till Vercel:**

1. Importera repot på [vercel.com/new](https://vercel.com/new)
2. Lägg till miljövariabeln `DATABASE_URL` (samma Neon-sträng som lokalt)
3. Valfritt: `CRON_SECRET` för att skydda `/api/capture`

Free tier räcker — sidan är server-renderad och läser bara från Neon. `vercel.json` lägger en daglig cron på `/api/capture` som skyddsnät; den täta insamlingen (var 15:e min) ligger kvar i GitHub Actions eftersom Vercels gratis-cron bara klarar 1×/dygn.

**Spelfil och Mina spel:** under tabellen finns *Ladda ner spelfil* (ladda upp på svenskaspel.se → Stryktipset → Externa → Ladda upp fil) och *Jag spelade det här*, som sparar tipset till `/spelat` där verklig vinst och förlust räknas fram när omgången är avgjord. Sparandet kräver koden i miljövariabeln `LOGG_NYCKEL`, både lokalt och på Vercel.

## CLI-användning

**Få ett systemförslag:**

```bash
npm run tips                         # visa giltiga systemstorlekar
npm run tips -- --rader 48           # ← systemet att lämna in
npm run tips -- --rader 96 --visa-rader     # med full radlista
npm run tips -- --rader 96 --draw 4968      # avgjord omgång, med facit
npm run tips -- --rader 48 --lage utdelning # mindre streckat, större utdelning vid träff
```

Ger garderingar per match (spik / halvgardering / helgardering) — det man faktiskt lämnar in. Väljer den kombination som maximerar sannolikheten att systemet innehåller rätt rad, inom din budget.

`--lage utdelning` (Mål i UI:t) tar högst 10 % lägre träffchans i utbyte mot mindre streckade tecken, så att potten delas med färre om du träffar. Typiskt ×1,1–2,3 i 13-utdelning (omgång 4970–4974). Gör förväntad avkastning mindre negativ, inte positiv.

**Se värdetabellen:**

```bash
npm run analyse                      # aktuell öppen omgång
npm run analyse -- --draw 4968       # en specifik omgång (med facit om avgjord)
```

Visar per match: streckprocent, marknadssannolikhet, värdekvot, streckrörelse sedan omgången öppnade, och flaggor för över-/understreckning. Streckrörelsen kommer från capture-daemonens snapshots och går inte att få i efterhand.

### Vad systemförslaget påstår

Det maximerar **träffchans för din budget**, enligt marknadsodds. Det påstår inte att systemet är lönsamt — backtesten gav trimmad ROI −94 till −98 %, och utbetalningen är 59,6 % av omsättningen. Förväntad avkastning är negativ oavsett hur systemet väljs. Verktyget skriver ut detta varje gång.

Torrkörning utan databas — visar vad som skulle skrivas:

```bash
npx tsx scripts/dry-run.ts
```

Tester och typkontroll:

```bash
npm test
npm run typecheck
```

## Drift

`.github/workflows/capture.yml` kör `npm run capture` var 15:e minut i en loop inuti 6-timmarsjobb (GitHub stryper korta cron-intervall). Kräver `DATABASE_URL` som repository secret.

**Endast Stryktipset capturas** (`CAPTURE_PRODUCTS` i `src/lib/svenskaspel.ts`). Europatipsets befintliga live-snapshots ligger kvar och får fortfarande facit, men nya samlas inte in. Trav-capturen är borttagen.

**Diskbudget.** Neon free tier tar slut vid 512 MB och då failar varje insert *tyst* — capture loggar `0 snapshots skrivna` och exitar 0. Det pågick 16–23 sep 2026 innan det upptäcktes; orsaken var rå ATG-payload i `race_snapshot` (467 MB av 489 MB). Capture kollar nu storleken före varje körning och exitar 1 över 450 MB.

Vercels free tier tillåter bara cron 1×/dygn med lös precision, därför ligger capture i GitHub Actions.

## Kod

| Fil | Ansvar |
|---|---|
| `src/lib/parse.ts` | Decimalkomma, öre-heltal, normalisering av streck |
| `src/lib/svenskaspel.ts` | Klient mot Svenska Spels API |
| `src/lib/atg.ts` | Klient mot ATG:s racinginfo-API (oanvänd, V75-spåret pausat) |
| `src/lib/ingest.ts` | Skriver omgång + snapshot (delad live/arkiv) |
| `src/db/schema.ts` | Drizzle-schema |
| `scripts/capture.ts` | Snapshot-daemonen (var 15:e min) |
| `scripts/fetch-results.ts` | Hämtar facit när omgångar avgjorts |
| `scripts/analyse.ts` | Värdetabellen |
| `scripts/tips.ts` | Systemförslag för given budget |
| `src/lib/system.ts` | Garderingsval (uttömmande sökning) |
| `src/lib/line-movement.ts` | Linjerörelseanalys (delad CLI/UI) |
| `src/lib/odds-api.ts` | The Odds API — oberoende marknadsodds |
| `scripts/backtest.ts` | Backtest med beslutsgrind |
| `scripts/calibrate-alpha.ts` | Kalibrerar medvinnarmodellen |
| `scripts/dry-run.ts` | Torrkörning mot live-API utan databas |

## Fällor som redan kostat tid

Tre saker i datan ser rimliga ut i fel skala och ger inga felmeddelanden:

- **Belopp** kommer som `"1522223,00"` — svenskt decimalkomma. Parsas via sträng till heltal öre, aldrig via float.
- **Streckprocent** är heltal som summerar till 99–101, inte 100. Normaliseras mot radsumman; att dela med 100 ger fel som kompounderar över 13 matcher.
- **ATG:s `betDistribution`** är hundradelar av procent (404 = 4,04 %), inte tiondelar. Summerar till 10000 per lopp — det är kontrollen som avslöjar skalan. Vinnarodds är hundradelar (989 = 9,89).

## Vad som är gjort och vad som inte är det

Klart:

- Snapshot-daemon i drift (GitHub Actions, var 15:e min, Stryktipset)
- Arkivimport: 801 omgångar med odds, streck, facit och verkliga utdelningar
- Medvinnarmodell kalibrerad: α = 1,068 (Stryktipset), 1,045 (Europatipset)
- Backtest med beslutsgrind → **ingen edge**
- Värdetabell för Stryktipset

Byggs inte:

- **EV-baserat radurval** — beslutsgrinden gav nej. Systemförslaget bygger på träffsannolikhet, inte på påstådd edge
- **Extrapott-signal** — potten annonseras inte före spelstopp (PRD §9.1)
- **Egen xG-modell** — fel måltavla, se PRD §7

Europatipset backtestat (PRD §12): samma slutsats, tydligare — rå ROI −79 till −85 % vid alla trösklar över 290 omgångar.

### Den sista öppna frågan

Alla tre undersökta spår är stängda med data. Kvar finns ett: **rör sig Svenska Spels linje förutsägbart?**

Finns både i UI:t (**/linjerorelse**, med progressmätare) och som CLI:

```bash
npm run line-movement
```

Kräver ~300 matcher med både live-odds och facit. Live-odds nollställs när en omgång avgörs, så bara omgångar daemonen capturat live räknas — det växer med ~40 matcher/vecka. Skriptet säger själv till när datan räcker och vägrar dra slutsatser innan dess.

Möjligt senare:

- V75/V85 — ATG-insamlingen avstängd 2026-09-23 (fyllde databasen, spåret var aldrig påbörjat). `race_*`-tabellerna finns kvar i schemat, men är tömda.
