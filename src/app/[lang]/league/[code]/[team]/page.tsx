import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ViewTransition } from "react";
import { Crest, FormDots, MatchList, PlacesCard, type ListedMatch, type Place } from "@/components/football";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { LEAGUE_CODES, data, isLeagueCode } from "@/lib/data";
import { findTeamElsewhere, getStandings, getTeam } from "@/lib/data/queries";
import { isLang, signed, t, teamName } from "@/lib/i18n";
import { paths } from "@/lib/paths";

export async function generateStaticParams() {
  // A metered API can't afford every team page at build time: prerender one
  // (required by Cache Components) and render the rest on first visit.
  const codes = data.prerenderAllTeams ? LEAGUE_CODES : LEAGUE_CODES.slice(0, 1);
  const all = await Promise.all(
    codes.map(async (code) => {
      const rows = await getStandings(code);
      return (data.prerenderAllTeams ? rows : rows.slice(0, 1)).map((r) => ({
        code: code.toLowerCase(),
        team: r.team.slug,
      }));
    }),
  );
  return all.flat();
}

export async function generateMetadata({ params }: PageProps<"/[lang]/league/[code]/[team]">): Promise<Metadata> {
  const { lang, code, team } = await params;
  const upper = code.toUpperCase();
  if (!isLeagueCode(upper) || !isLang(lang)) return {};
  const detail = await getTeam(upper, team);
  return detail ? { title: `${teamName(detail.row.team, lang)} · ${detail.league.name}` } : {};
}

export default async function TeamPage({ params }: PageProps<"/[lang]/league/[code]/[team]">) {
  const { lang, code, team } = await params;
  const upper = code.toUpperCase();
  if (!isLang(lang) || !isLeagueCode(upper)) notFound();
  const detail = await getTeam(upper, team);
  if (!detail) notFound();

  const dict = t(lang);
  const { league, row, recent, upcoming, home, away } = detail;
  const name = teamName(row.team, lang);

  // The same club in the other kind of competition: its UEFA competition for a
  // league team, its domestic league for a UEFA competition team.
  const elsewhere = await findTeamElsewhere(league.code, row.team);
  const others = await Promise.all(
    elsewhere.map(async (e) => {
      try {
        const detail = await getTeam(e.league.code, e.row.team.slug);
        // Never mix sample matches into live ones.
        return { place: e, detail: detail && !!detail.league.sample === !!league.sample ? detail : null };
      } catch {
        return { place: e, detail: null }; // its matches are optional here
      }
    }),
  );
  const here: Place = { league, row };
  const domestic = league.kind === "league" ? here : elsewhere[0];
  const european = league.kind === "cup" ? here : elsewhere[0];

  const allUpcoming: ListedMatch[] = [
    ...upcoming,
    ...others.flatMap(({ place, detail }) =>
      (detail?.upcoming ?? []).map((m) => ({ ...m, competition: place.league, teamSlug: place.row.team.slug })),
    ),
  ].sort((a, b) => `${a.date} ${a.kickoff}`.localeCompare(`${b.date} ${b.kickoff}`));
  const mixed = others.some((o) => o.detail?.upcoming.length);
  // Position is in the hero box, so it is not repeated as a tile.
  const tiles: Array<[string, string]> = [
    [dict.team.points, String(row.points)],
    [dict.team.goalsFor, String(row.goalsFor)],
    [dict.team.goalsAgainst, String(row.goalsAgainst)],
    [dict.team.goalDiff, signed(row.goalDifference)],
  ];

  return (
    <div className="page">
      <SiteHeader lang={lang} current="leagues" />
      <main className="container">
        <div className="page-head" style={{ gap: 16 }}>
          <nav className="breadcrumb body-s muted" aria-label="Breadcrumb">
            <Link href={paths.overview(lang)}>{dict.nav.overview}</Link>
            <span aria-hidden="true">/</span>
            <Link href={paths.league(lang, league.code)}>{league.name}</Link>
            <span aria-hidden="true">/</span>
            <span aria-current="page">{name}</span>
          </nav>
          <div className="identity">
            <ViewTransition name={`crest-${row.team.slug}`} share="morph" default="none">
              <Crest team={row.team} size="l" />
            </ViewTransition>
            <div>
              <h1 className="display-xl">{name}</h1>
              <p className="muted" style={{ margin: 0 }}>
                {league.name} · {dict.team.position(row.position)} · {league.country[lang]}
              </p>
            </div>
          </div>
        </div>

        {league.sample && data.source !== "sample" && (
          <p className="notice body-s" role="status">
            {dict.sampleNotice}
          </p>
        )}
        {detail.matchesUnavailable && (
          <p className="notice body-s" role="status">
            {dict.matchesUnavailable}
          </p>
        )}

        <div className="bento">
          <section className="card panel bento__hero">
            <PlacesCard domestic={domestic} european={european} lang={lang} />
            <h2 className="heading-s">{dict.team.form}</h2>
            <FormDots form={row.form} lang={lang} large />
          </section>

          {tiles.map(([label, value]) => (
            <div key={label} className="card stat-tile">
              <span className="label-s muted">{label}</span>
              <span className="display-l" data-count={value}>
                {value}
              </span>
            </div>
          ))}

          <section className="card panel bento__tall">
            <h2 className="heading-s">{dict.team.recent}</h2>
            <MatchList matches={recent} teamSlug={row.team.slug} league={league} lang={lang} showResult />
          </section>
          <section className="card panel bento__wide">
              <h2 className="heading-s">{dict.team.upcoming}</h2>
              {allUpcoming.length ? (
                <MatchList
                  matches={allUpcoming}
                  teamSlug={row.team.slug}
                  league={league}
                  lang={lang}
                  showResult={false}
                  showCompetition={mixed}
                />
              ) : (
                <p className="body-s muted">{dict.team.noUpcoming}</p>
              )}
          </section>
          <section className="card panel bento__wide">
              <h2 className="heading-s">{dict.team.homeAway}</h2>
              <table className="split-table">
                <thead className="label-s">
                  <tr>
                    <th scope="col">
                      <span className="visually-hidden">{dict.table.team}</span>
                    </th>
                    <th scope="col">{dict.team.home}</th>
                    <th scope="col">{dict.team.away}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>{dict.team.played}</td>
                    <td>{home.played}</td>
                    <td>{away.played}</td>
                  </tr>
                  <tr>
                    <td>{dict.team.wdl}</td>
                    <td>{`${home.won} – ${home.drawn} – ${home.lost}`}</td>
                    <td>{`${away.won} – ${away.drawn} – ${away.lost}`}</td>
                  </tr>
                  <tr>
                    <td>{dict.team.goals}</td>
                    <td>{`${home.goalsFor}:${home.goalsAgainst}`}</td>
                    <td>{`${away.goalsFor}:${away.goalsAgainst}`}</td>
                  </tr>
                  <tr>
                    <td>{dict.team.points}</td>
                    <td>{home.points}</td>
                    <td>{away.points}</td>
                  </tr>
                </tbody>
              </table>
          </section>
        </div>
      </main>
      <SiteFooter lang={lang} />
    </div>
  );
}
