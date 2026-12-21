import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { LeagueCard, MoreLeagues } from "@/components/football";
import { HeroTitle, LeaderTicker } from "@/components/Hero";
import { PitchPlayers } from "@/components/pitch/Players";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { data, LEAGUES, type League, type StandingRow } from "@/lib/data";
import { knownLeaders } from "@/lib/data/leaders";
import { getLeague, getLeagues, getStandings } from "@/lib/data/queries";
import { formatDate, isLang, t, type Lang } from "@/lib/i18n";

const MORE = LEAGUES.filter((l) => l.more);

/**
 * Live data: the featured leaders plus the other top flights already loaded
 * by this server (no extra requests). Per request, so newly loaded ones show up.
 */
async function LiveTicker({ leagues, tables, lang }: { leagues: League[]; tables: StandingRow[][]; lang: Lang }) {
  await connection();
  const known = knownLeaders();
  return (
    <LeaderTicker
      leagues={[...leagues, ...known.map((k) => k.league)]}
      tables={[...tables, ...known.map((k) => [k.row])]}
      lang={lang}
    />
  );
}

export default async function OverviewPage({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const dict = t(lang);
  const leagues = await getLeagues();
  const tables = await Promise.all(leagues.map((l) => getStandings(l.code)));
  const updatedAt = leagues.map((l) => l.updatedAt).sort().at(-1);
  // Sample data costs nothing: the ticker shows every league's leader.
  const sample = data.source === "sample";
  const more = sample ? (await Promise.all(MORE.map((l) => getLeague(l.code)))).filter((l) => l !== null) : [];
  const moreTables = await Promise.all(more.map((l) => getStandings(l.code)));

  return (
    <div className="page">
      <SiteHeader lang={lang} current="overview" />
      <main className="container">
        <div className="page-head">
          <HeroTitle text={dict.overview.title} />
          <div className="page-head__meta">
            <p className="muted" style={{ margin: 0 }}>
              {dict.overview.subtitle} {leagues[0]?.season}
            </p>
            {updatedAt && (
              <span className="body-s muted">
                {dict.updated}: {formatDate(updatedAt, lang, true)}
              </span>
            )}
          </div>
          {sample ? (
            <LeaderTicker leagues={[...leagues, ...more]} tables={[...tables, ...moreTables]} lang={lang} />
          ) : (
            <Suspense fallback={<LeaderTicker leagues={leagues} tables={tables} lang={lang} />}>
              <LiveTicker leagues={leagues} tables={tables} lang={lang} />
            </Suspense>
          )}
        </div>
        <div className="league-grid">
          {/* The UEFA competitions first, then the leagues. */}
          {leagues
            .map((league, i) => ({ league, top: tables[i].slice(0, 3) }))
            .sort((a, b) => Number(b.league.kind === "cup") - Number(a.league.kind === "cup"))
            .map(({ league, top }) => (
              <LeagueCard key={league.code} league={league} top={top} lang={lang} />
            ))}
        </div>
        <MoreLeagues lang={lang} />
      </main>
      <SiteFooter lang={lang} />
      <PitchPlayers />
    </div>
  );
}
