import Link from "next/link";
import type { League, StandingRow } from "@/lib/data/types";
import { type Lang, t, teamName } from "@/lib/i18n";
import { paths } from "@/lib/paths";

/** "European Leagues": the last word is painted lime letter by letter; letters shake on hover (globals.css). */
export function HeroTitle({ text }: { text: string }) {
  const words = text.split(" ");
  let i = 0;
  return (
    <h1 className="hero-title" aria-label={text}>
      {words.map((word, w) => {
        const last = w === words.length - 1;
        return (
          <span key={w} className={last ? "hero-title__word hero-title__word--accent" : "hero-title__word"} aria-hidden="true">
            {[...word].map((ch) => (
              <span key={i} className="hero-title__letter" style={{ "--i": i++ } as React.CSSProperties}>
                {ch}
              </span>
            ))}
          </span>
        );
      })}
    </h1>
  );
}

/** Stadium LED board scrolling every competition's leader. Uses data the page already has. */
export function LeaderTicker({ leagues, tables, lang }: { leagues: League[]; tables: StandingRow[][]; lang: Lang }) {
  const items = leagues
    .map((league, i) => ({ league, row: tables[i]?.[0] }))
    .filter((x): x is { league: League; row: StandingRow } => !!x.row);
  if (items.length === 0) return null;

  const list = (copy: boolean) =>
    items.map(({ league, row }) => (
      <Link
        key={`${copy}-${league.code}`}
        href={paths.league(lang, league.code)}
        className="ticker__item"
        tabIndex={copy ? -1 : undefined}
      >
        {/* The other top flights by country: many are just "Premier League". */}
        <span className="ticker__code">
          {league.kind === "league" && league.uefaRank === null ? league.country[lang] : league.name}
        </span>
        <span className="ticker__team">{teamName(row.team, lang)}</span>
        <span className="ticker__pts">{row.points}</span>
      </Link>
    ));

  return (
    <nav className="ticker" aria-label={t(lang).overview.leaders}>
      {/* ~3.5s per leader, so the speed stays the same however many there are. */}
      <div className="ticker__track" style={{ animationDuration: `${items.length * 3.5}s` }}>
        <div className="ticker__list">{list(false)}</div>
        {/* Second copy makes the loop seamless; hidden from assistive tech. */}
        <div className="ticker__list" aria-hidden="true">
          {list(true)}
        </div>
      </div>
    </nav>
  );
}
