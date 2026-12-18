# footballmania

Minimal, bilingual (ΕΛ / EN) standings for the top 10 leagues of the UEFA
association ranking, plus the Champions League, Europa League and Conference
League (league-phase table and knockout bracket). Built with Next.js (App Router, Cache Components) from the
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
- `src/lib/data/leagues.ts`: the 10 leagues and 3 UEFA competitions, team lists and zone rules
- `src/lib/data/knockout.ts`: builds the knockout bracket (ties, aggregates, penalties) from matches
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
requests are needed. Only one team page is prerendered at build time; the rest
render on first visit. Team pages share one fetch of the league's matches (2–4
requests per league, 100 matches each), and team links are not prefetched. A full
build makes about 12 requests.

When the API fails (for example `429 Too Many Requests` once the daily limit is
used up), the app falls back per league to sample data, or shows a team without
its matches, and caches that fallback for minutes only. A team that can't be loaded
at all gets a "data temporarily unavailable" page (`error.tsx`), not a 404.

A team page also shows the club's position in its other competition (its
UEFA competition for a league team, its domestic league for a UEFA team) and
mixes both competitions' upcoming matches, tagged with a badge. Clubs are
matched by the provider's team id, so this reads the cached standings and the
other competition's (shared, cached) matches only.

UEFA competitions use the same endpoints. Their league-phase zones are fixed
(1–8 round of 16, 9–24 knockout play-offs, 25–36 out). The knockout bracket comes
from the competition's matches (rounds "Round of 32" … "Final"); before February,
when no knockout match exists yet, it makes no request and shows an empty state.

The standings endpoint has no recent form, so the table hides the Form column with
live data; team pages compute form from the team's matches.
