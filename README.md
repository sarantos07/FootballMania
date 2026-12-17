# footballmania

Minimal, bilingual (ΕΛ / EN) standings for the top 10 leagues of the UEFA
association ranking. Built with Next.js (App Router, Cache Components) from the
Figma design "footballmania — MVP".

## Run

```bash
npm install
npm run dev      # http://localhost:3000 → redirects to /el

# production build, then serve it
npm run build
npm start
```

## Routes

| Route | Page |
| --- | --- |
| `/el`, `/en` | Overview: one card per league with the top 3 |
| `/[lang]/league/[code]` | Full standings (`eng`, `ita`, `esp`, `ger`, `fra`, `por`, `bel`, `ned`, `tur`, `gre`) |
| `/[lang]/league/[code]/[team]` | Team page: form, recent results, upcoming matches, home/away split |

## Structure

- `src/app/globals.css`: design tokens (same names as the Figma variables) and all styles
- `src/lib/i18n.ts`: Greek/English dictionary and formatting helpers
- `src/lib/data/types.ts`: `DataProvider` interface that every data source implements
- `src/lib/data/highlightly.ts`: Highlightly API provider, with fallback to sample data
- `src/lib/data/mock.ts`: deterministic sample season (fixtures → results → standings)
- `src/lib/data/leagues.ts`: the 10 leagues, team lists and approximate zone rules
- `src/lib/data/queries.ts`: cached (`"use cache"`) data access used by pages
- `src/components/`: header, language toggle, cards, table, match list

## Data

Two data sources implement `DataProvider` (`src/lib/data/types.ts`):

- **Highlightly** (`src/lib/data/highlightly.ts`), used when `HIGHLIGHTLY_API_KEY` is set.
  Copy `.env.example` to `.env.local` and add your key from https://highlightly.net.
- **Sample data** (`src/lib/data/mock.ts`), used without a key, and per league
  whenever the API fails. Pages then show a notice that the data is sample data.

The free Highlightly plan allows 100 requests a day, so every response is cached
for 4 hours (standings and team matches). League ids are pinned in `leagues.ts` and
the season is derived from the date (2026 = 2026/27, starting in July), so no lookup
requests are needed. Only one team page is prerendered at build time; the rest are
fetched on first visit (2 requests each). A full build makes about 12 requests.

The standings endpoint has no recent form, so the table hides the Form column with
live data; team pages compute form from the team's matches.
