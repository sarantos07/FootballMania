import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ViewTransition } from "react";
import { CompetitionTabs } from "@/components/CompetitionTabs";
import { Crest, FormDots, MatchList, PlacesCard, type ListedMatch } from "@/components/football";
import { LeagueLogo } from "@/components/LeagueMarks";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { LEAGUE_CODES, data, isLeagueCode } from "@/lib/data";
import type { Result } from "@/lib/data";
import { getProfile, getStandings, getTeam, type ProfilePart } from "@/lib/data/queries";
import { isLang, signed, t, teamName, type Lang } from "@/lib/i18n";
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

/** Points, goals and the home/away split of the team in one competition. */
function StatsPanel({ part, lang }: { part: ProfilePart; lang: Lang }) {
  const dict = t(lang);
  const { row } = part;
  // Some sources have no home/away tables (all zeros): leave the split out then.
  const hasSplit = !!part.detail && part.detail.home.played + part.detail.away.played > 0;
  const home = hasSplit ? part.detail?.home : undefined;
  const away = hasSplit ? part.detail?.away : undefined;
  const tiles: Array<[string, string]> = [
    [dict.team.points, String(row.points)],
    [dict.team.goalsFor, String(row.goalsFor)],
    [dict.team.goalsAgainst, String(row.goalsAgainst)],
    [dict.team.goalDiff, signed(row.goalDifference)],
  ];
  return (
    <div className="stats-panel">
      <div className="mini-tiles">
        {tiles.map(([label, value]) => (
          <div key={label} className="mini-tile">
            <span className="label-s muted">{label}</span>
            <span className="display-l" data-count={value}>
              {value}
            </span>
          </div>
        ))}
      </div>
      {home && away && (
        <table className="split-table">
          <caption className="heading-s">{dict.team.homeAway}</caption>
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
      )}
    </div>
  );
}

/** A team's matches in every competition it plays in, tagged with that competition. */
function listed(parts: ProfilePart[], pick: "recent" | "upcoming"): ListedMatch[] {
  return parts.flatMap((p) => (p.detail?.[pick] ?? []).map((m) => ({ ...m, competition: p.league, teamSlug: p.row.team.slug })));
}

function resultOf(m: ListedMatch): Result {
  const isHome = m.home.slug === m.teamSlug;
  const gf = (isHome ? m.homeGoals : m.awayGoals) ?? 0;
  const ga = (isHome ? m.awayGoals : m.homeGoals) ?? 0;
  return gf > ga ? "W" : gf === ga ? "D" : "L";
}

/**
 * One profile per club, whichever competition it was opened from: a UEFA
 * competition address redirects to the club's domestic league address.
 */
export default async function TeamPage({ params }: PageProps<"/[lang]/league/[code]/[team]">) {
  const { lang, code, team } = await params;
  const upper = code.toUpperCase();
  if (!isLang(lang) || !isLeagueCode(upper)) notFound();
  const profile = await getProfile(upper, team);
  if (!profile) notFound();
  const { parts, club } = profile;
  const main = parts[0];
  if (main.league.code !== upper) redirect(paths.team(lang, main.league.code, main.row.team.slug));

  const dict = t(lang);
  const { league, row } = main;
  const name = teamName(row.team, lang);
  const when = (m: ListedMatch) => `${m.date} ${m.kickoff}`;
  const recent = listed(parts, "recent").sort((a, b) => when(b).localeCompare(when(a))).slice(0, 5);
  const upcoming = listed(parts, "upcoming").sort((a, b) => when(a).localeCompare(when(b))).slice(0, 5);
  const form = recent.map(resultOf).reverse(); // oldest first
  const mixed = parts.length > 1;
  const facts: Array<[string, string]> = [
    ...(club?.venue ? [[dict.team.venue, club.venue] as [string, string]] : []),
    ...(club?.founded ? [[dict.team.founded, String(club.founded)] as [string, string]] : []),
    ...(club?.coach ? [[dict.team.coach, club.coach] as [string, string]] : []),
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
              {facts.length > 0 && (
                <p className="club-facts body-s muted">
                  {facts.map(([label, value]) => (
                    <span key={label}>
                      {label}: <strong>{value}</strong>
                    </span>
                  ))}
                </p>
              )}
            </div>
          </div>
        </div>

        {league.sample && data.source !== "sample" && (
          <p className="notice body-s" role="status">
            {dict.sampleNotice}
          </p>
        )}
        {parts.some((p) => !p.detail || p.detail.matchesUnavailable) && (
          <p className="notice body-s" role="status">
            {dict.matchesUnavailable}
          </p>
        )}

        <div className="bento">
          <section className="card panel bento__hero">
            <PlacesCard places={parts} lang={lang} />
            <h2 className="heading-s">{dict.team.form}</h2>
            <FormDots form={form} lang={lang} large />
          </section>

          <section className="card panel bento__hero">
            <h2 className="heading-s">{dict.team.stats}</h2>
            <CompetitionTabs
              label={dict.team.stats}
              tabs={parts.map((p) => ({
                key: p.league.code,
                label: (
                  <>
                    <LeagueLogo code={p.league.code} size="s" />
                    {p.league.name}
                  </>
                ),
                panel: <StatsPanel part={p} lang={lang} />,
              }))}
            />
          </section>

          <section className="card panel bento__wide">
            <h2 className="heading-s">{dict.team.recent}</h2>
            {recent.length ? (
              <MatchList matches={recent} teamSlug={row.team.slug} league={league} lang={lang} showResult showCompetition={mixed} />
            ) : (
              <p className="body-s muted">—</p>
            )}
          </section>
          <section className="card panel bento__wide">
            <h2 className="heading-s">{dict.team.upcoming}</h2>
            {upcoming.length ? (
              <MatchList
                matches={upcoming}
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
        </div>
      </main>
      <SiteFooter lang={lang} />
    </div>
  );
}
