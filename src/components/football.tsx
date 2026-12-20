import Link from "next/link";
import { ViewTransition } from "react";
import { FEATURED, LEAGUES } from "@/lib/data/leagues";
import type { CompetitionKind, KnockoutRound, League, Match, Result, StandingRow, Team, Tie } from "@/lib/data/types";
import { formatDate, signed, t, teamName, type Lang } from "@/lib/i18n";
import { CrestImage } from "./CrestImage";
import { CodeMark, LeagueLogo } from "./LeagueMarks";
import { paths } from "@/lib/paths";

export function Crest({ team, size = "s" }: { team: Team; size?: "s" | "m" | "l" }) {
  const cls = `crest${size === "s" ? "" : ` crest--${size}`}`;
  if (team.logo) return <CrestImage src={team.logo} initials={team.initials} className={cls} />;
  return (
    <span className={cls} aria-hidden="true">
      {team.initials}
    </span>
  );
}

export function FormDots({ form, lang, large = false }: { form: Result[]; lang: Lang; large?: boolean }) {
  const dict = t(lang);
  return (
    <span className={`form${large ? " form--l" : ""}`}>
      {form.map((r, i) => (
        <span key={i} className={`form-dot form-dot--${r}`} title={dict.resultLong[r]}>
          <span aria-hidden="true">{dict.result[r]}</span>
          <span className="visually-hidden">{dict.resultLong[r]}</span>
        </span>
      ))}
    </span>
  );
}

export function LeagueCard({ league, top, lang }: { league: League; top: StandingRow[]; lang: Lang }) {
  const dict = t(lang);
  return (
    <Link href={paths.league(lang, league.code)} className="card league-card">
      <div className="league-card__top">
        <LeagueLogo code={league.code} />
        <div className="league-card__titles">
          <h2 className="heading-m">{league.name}</h2>
          <span className="body-s muted">{league.country[lang]}</span>
        </div>
        <CodeMark code={league.code} className="code-badge label-s" />
        <span className="label-s muted" title={league.uefaRank ? undefined : dict.europe}>
          {league.uefaRank ? `#${league.uefaRank}` : "UEFA"}
        </span>
      </div>
      <ol className="mini-rows">
        {top.map((row) => (
          <li key={row.team.slug} className="mini-row">
            <span className="mini-row__pos">{row.position}</span>
            <Crest team={row.team} />
            <span className="mini-row__team">{teamName(row.team, lang)}</span>
            <span className="mini-row__pts">{row.points}</span>
          </li>
        ))}
      </ol>
      <span className="cta label-m">{dict.overview.fullTable} →</span>
    </Link>
  );
}

/** Chips for the featured competitions; from the config, so they cost no requests. */
export function LeagueChips({ current, lang }: { current: string; lang: Lang }) {
  return (
    <nav className="chips" aria-label={t(lang).nav.leagues}>
      {FEATURED.map((l) => (
        <Link
          key={l.code}
          href={paths.league(lang, l.code)}
          className="chip label-m"
          aria-current={l.code === current ? "page" : undefined}
        >
          <LeagueLogo code={l.code} size="s" />
          {l.name}
          <CodeMark code={l.code} className="chip__code label-s" />
        </Link>
      ))}
    </nav>
  );
}

/** The other UEFA top flights, by country (in the UI language). */
export function MoreLeagues({ lang, current, collapsible = false }: { lang: Lang; current?: string; collapsible?: boolean }) {
  const dict = t(lang).more;
  const more = LEAGUES.filter((l) => l.more).sort((a, b) => a.country[lang].localeCompare(b.country[lang], lang));
  const list = (
    <ul className="more-leagues__grid">
      {more.map((l) => (
        <li key={l.code}>
          <Link
            href={paths.league(lang, l.code)}
            className="more-leagues__link"
            aria-current={l.code === current ? "page" : undefined}
            prefetch={false}
          >
            <LeagueLogo code={l.code} />
            <span className="more-leagues__country">
              {l.country[lang]} <CodeMark code={l.code} className="chip__code label-s" />
            </span>
            <span className="body-s muted">{l.name}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
  if (!collapsible) {
    return (
      <section className="more-leagues" aria-labelledby="more-leagues-title">
        <h2 id="more-leagues-title" className="heading-m">{dict.title}</h2>
        <p className="body-s muted">{dict.note}</p>
        {list}
      </section>
    );
  }
  return (
    <details className="more-leagues more-leagues--details">
      <summary className="label-m">
        {dict.title} ({more.length})
      </summary>
      {list}
    </details>
  );
}

export function StandingsTable({ league, rows, lang }: { league: League; rows: StandingRow[]; lang: Lang }) {
  const c = t(lang).table;
  if (rows.length === 0) return <p className="card notice body-s">{c.empty}</p>;
  // Some data sources have no recent-form data in their standings.
  const showForm = rows.some((r) => r.form.length > 0);
  return (
    <div className="card table-card">
      <table className="standings">
        <caption className="visually-hidden">
          {c.caption} — {league.name}
        </caption>
        <thead className="label-s">
          <tr>
            <th className="col-zone" aria-hidden="true" />
            <th scope="col" className="col-pos">{c.pos}</th>
            <th scope="col" className="col-team">{c.team}</th>
            <th scope="col">{c.p}</th>
            <th scope="col" className="hide-mobile">{c.w}</th>
            <th scope="col" className="hide-mobile">{c.d}</th>
            <th scope="col" className="hide-mobile">{c.l}</th>
            <th scope="col" className="hide-mobile">{c.goals}</th>
            <th scope="col">{c.gd}</th>
            <th scope="col" className="col-pts">{c.pts}</th>
            {showForm && <th scope="col" className="col-form hide-mobile">{c.form}</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.team.slug}>
              <td className="col-zone">
                {r.zone && <span className={`zone-bar zone-bar--${r.zone}`} title={t(lang).zones[r.zone]} />}
              </td>
              <td className="col-pos">{r.position}</td>
              <td className="col-team">
                <Link href={paths.team(lang, league.code, r.team.slug)} className="team-link" prefetch={false}>
                  {/* Morphs into the big crest on the team page (when that page renders without a loading state). */}
                  <ViewTransition name={`crest-${r.team.slug}`} share="morph" default="none">
                    <Crest team={r.team} />
                  </ViewTransition>
                  <span className="team-link__name">{teamName(r.team, lang)}</span>
                </Link>
              </td>
              <td className="col-num">{r.played}</td>
              <td className="col-num hide-mobile">{r.won}</td>
              <td className="col-num hide-mobile">{r.drawn}</td>
              <td className="col-num hide-mobile">{r.lost}</td>
              <td className="col-num hide-mobile">
                {r.goalsFor}:{r.goalsAgainst}
              </td>
              <td className="col-num">{signed(r.goalDifference)}</td>
              <td className="col-pts">{r.points}</td>
              {showForm && (
                <td className="col-form hide-mobile">
                  <FormDots form={r.form} lang={lang} />
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function ZoneLegend({ lang, kind }: { lang: Lang; kind: CompetitionKind }) {
  const z = t(lang).zones;
  const keys = kind === "cup" ? (["R16", "PO", "OUT"] as const) : (["CL", "EL", "REL"] as const);
  return (
    <div className="legend body-s muted">
      {keys.map((k) => (
        <span key={k} className="legend__item">
          <span className={`legend__swatch zone-bar--${k}`} />
          {z[k]}
        </span>
      ))}
    </div>
  );
}

/** A match from any competition: `competition` and `teamSlug` override the list's own. */
export type ListedMatch = Match & { competition?: League; teamSlug?: string };

const CUP_SHORT: Partial<Record<League["code"], string>> = { UCL: "CL", UEL: "EL", UECL: "ECL" };

export function MatchList({
  matches,
  teamSlug,
  league,
  lang,
  showResult,
  showCompetition = false,
}: {
  matches: ListedMatch[];
  teamSlug: string;
  league: League;
  lang: Lang;
  showResult: boolean;
  /** Tag each match with its competition (for lists mixing league and European matches). */
  showCompetition?: boolean;
}) {
  const dict = t(lang);
  return (
    <ul className="match-list">
      {matches.map((m) => {
        const comp = m.competition ?? league;
        const isHome = m.home.slug === (m.teamSlug ?? teamSlug);
        const opponent = isHome ? m.away : m.home;
        const played = m.homeGoals !== undefined && m.awayGoals !== undefined;
        const gf = isHome ? m.homeGoals! : m.awayGoals!;
        const ga = isHome ? m.awayGoals! : m.homeGoals!;
        const result: Result | null = played ? (gf > ga ? "W" : gf === ga ? "D" : "L") : null;
        return (
          <li key={`${comp.code}-${m.date}-${opponent.slug}`} className="match-row">
            <span className="match-row__date body-s muted">{formatDate(m.date, lang)}</span>
            {showCompetition && (
              <span
                className={`comp-badge label-s${comp.kind === "cup" ? " comp-badge--cup" : ""}`}
                title={comp.name}
              >
                {CUP_SHORT[comp.code] ?? dict.team.leagueShort}
              </span>
            )}
            <span className="venue-badge label-s" title={isHome ? dict.team.home : dict.team.away}>
              {isHome ? dict.team.homeShort : dict.team.awayShort}
            </span>
            <Crest team={opponent} />
            <Link href={paths.team(lang, comp.code, opponent.slug)} className="match-row__opp" prefetch={false}>
              {teamName(opponent, lang)}
            </Link>
            <span className="match-row__score">{played ? `${gf} – ${ga}` : m.kickoff}</span>
            {showResult && result && <FormDots form={[result]} lang={lang} />}
          </li>
        );
      })}
    </ul>
  );
}

/** One side of a tie: crest, name, aggregate. The winner is emphasised. */
function TieSide({ team, goals, won, lost, lang }: { team: Team; goals?: number; won: boolean; lost: boolean; lang: Lang }) {
  return (
    <div className={`tie__side${won ? " tie__side--won" : ""}${lost ? " tie__side--lost" : ""}`}>
      <Crest team={team} />
      <span className="tie__name">{teamName(team, lang)}</span>
      <span className="tie__agg">{goals ?? ""}</span>
    </div>
  );
}

function TieCard({ tie, lang }: { tie: Tie; lang: Lang }) {
  const k = t(lang).knockout;
  const next = tie.legs.find((m) => m.homeGoals === undefined);
  return (
    <li className="tie">
      <TieSide team={tie.a} goals={tie.aggA} won={tie.winner === "a"} lost={tie.winner === "b"} lang={lang} />
      <TieSide team={tie.b} goals={tie.aggB} won={tie.winner === "b"} lost={tie.winner === "a"} lang={lang} />
      <div className="tie__meta body-s muted">
        {tie.legs
          .filter((m) => m.homeGoals !== undefined)
          .map((m) => `${m.homeGoals}–${m.awayGoals}`)
          .join(" · ")}
        {tie.penalties && ` (${k.pens} ${tie.penalties[0]}–${tie.penalties[1]})`}
        {next && `${tie.legs.some((m) => m.homeGoals !== undefined) ? " · " : ""}${formatDate(next.date, lang)} ${next.kickoff}`}
      </div>
    </li>
  );
}

/** Knockout bracket of a UEFA competition: one column per round. */
export function KnockoutBracket({ rounds, lang }: { rounds: KnockoutRound[]; lang: Lang }) {
  const k = t(lang).knockout;
  return (
    <section className="card panel" aria-labelledby="knockout-title">
      <h2 id="knockout-title" className="heading-s">
        {k.title}
      </h2>
      {rounds.length === 0 ? (
        <p className="body-s muted" style={{ margin: 0 }}>
          {k.empty}
        </p>
      ) : (
        <div className="bracket">
          {rounds.map((round) => (
            <div key={round.key} className="bracket__round">
              <h3 className="label-s muted">{k.rounds[round.key]}</h3>
              <ol className="bracket__ties">
                {round.ties.map((tie) => (
                  <TieCard key={`${tie.a.slug}-${tie.b.slug}`} tie={tie} lang={lang} />
                ))}
              </ol>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

/** One competition the team plays in, with its position there. */
export interface Place {
  league: League;
  row: StandingRow;
}

function PlaceTile({ label, place, empty, lang }: { label: string; place?: Place; empty: string; lang: Lang }) {
  const dict = t(lang);
  return (
    <div className="card place-tile">
      <span className="label-s muted">{label}</span>
      {place ? (
        <>
          <span className="place-tile__value">
            {place.row.zone && <span className={`zone-dot zone-bar--${place.row.zone}`} aria-hidden="true" />}
            <span className="display-l">{lang === "el" ? `${place.row.position}η` : `#${place.row.position}`}</span>
          </span>
          <span className="body-s">
            <Link href={paths.league(lang, place.league.code)} prefetch={false}>
              {place.league.name}
            </Link>
            {place.row.zone && <span className="muted"> · {dict.zones[place.row.zone]}</span>}
          </span>
        </>
      ) : (
        <span className="body-s muted">{empty}</span>
      )}
    </div>
  );
}

/** The team's position in its domestic league and in its UEFA competition(s). */
export function PlacesCard({ places, lang }: { places: Place[]; lang: Lang }) {
  const dict = t(lang);
  const domestic = places.find((p) => p.league.kind === "league");
  const european = places.filter((p) => p.league.kind === "cup");
  return (
    <section className="place-tiles" aria-label={dict.team.places}>
      <PlaceTile label={dict.team.domestic} place={domestic} empty={dict.team.noDomestic} lang={lang} />
      {european.length ? (
        european.map((p) => <PlaceTile key={p.league.code} label={dict.team.european} place={p} empty="" lang={lang} />)
      ) : (
        <PlaceTile label={dict.team.european} empty={dict.team.notInEurope} lang={lang} />
      )}
    </section>
  );
}
