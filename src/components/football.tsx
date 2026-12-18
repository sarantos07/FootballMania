import Link from "next/link";
import type { League, Match, Result, StandingRow, Team } from "@/lib/data/types";
import { formatDate, signed, t, teamName, type Lang } from "@/lib/i18n";
import { CrestImage } from "./CrestImage";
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
        <span className="code-badge label-s">{league.code}</span>
        <div className="league-card__titles">
          <h2 className="heading-m">{league.name}</h2>
          <span className="body-s muted">{league.country[lang]}</span>
        </div>
        <span className="label-s muted">#{league.uefaRank}</span>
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

export function LeagueChips({ leagues, current, lang }: { leagues: League[]; current: string; lang: Lang }) {
  return (
    <nav className="chips" aria-label={t(lang).nav.leagues}>
      {leagues.map((l) => (
        <Link
          key={l.code}
          href={paths.league(lang, l.code)}
          className="chip label-m"
          aria-current={l.code === current ? "page" : undefined}
        >
          <span className="chip__code label-s">{l.code}</span>
          {l.name}
        </Link>
      ))}
    </nav>
  );
}

export function StandingsTable({ league, rows, lang }: { league: League; rows: StandingRow[]; lang: Lang }) {
  const c = t(lang).table;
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
                  <Crest team={r.team} />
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

export function ZoneLegend({ lang }: { lang: Lang }) {
  const z = t(lang).zones;
  return (
    <div className="legend body-s muted">
      {(["CL", "EL", "REL"] as const).map((k) => (
        <span key={k} className="legend__item">
          <span className={`legend__swatch zone-bar--${k}`} />
          {z[k]}
        </span>
      ))}
    </div>
  );
}

export function MatchList({
  matches,
  teamSlug,
  league,
  lang,
  showResult,
}: {
  matches: Match[];
  teamSlug: string;
  league: League;
  lang: Lang;
  showResult: boolean;
}) {
  const dict = t(lang);
  return (
    <ul className="match-list">
      {matches.map((m) => {
        const isHome = m.home.slug === teamSlug;
        const opponent = isHome ? m.away : m.home;
        const played = m.homeGoals !== undefined && m.awayGoals !== undefined;
        const gf = isHome ? m.homeGoals! : m.awayGoals!;
        const ga = isHome ? m.awayGoals! : m.homeGoals!;
        const result: Result | null = played ? (gf > ga ? "W" : gf === ga ? "D" : "L") : null;
        return (
          <li key={`${m.date}-${opponent.slug}`} className="match-row">
            <span className="match-row__date body-s muted">{formatDate(m.date, lang)}</span>
            <span className="venue-badge label-s" title={isHome ? dict.team.home : dict.team.away}>
              {isHome ? dict.team.homeShort : dict.team.awayShort}
            </span>
            <Crest team={opponent} />
            <Link href={paths.team(lang, league.code, opponent.slug)} className="match-row__opp" prefetch={false}>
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
