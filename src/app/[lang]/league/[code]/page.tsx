import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { KnockoutBracket, LeagueChips, StandingsTable, ZoneLegend } from "@/components/football";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { LEAGUE_CODES, data, isLeagueCode } from "@/lib/data";
import { getKnockout, getLeague, getLeagues, getStandings } from "@/lib/data/queries";
import { isLang, t } from "@/lib/i18n";
import { paths } from "@/lib/paths";

// Every league page is prerendered (all codes × both languages), so there is
// nothing to stream: let navigation wait for the full page instead of a shell.
export const instant = false;

export function generateStaticParams() {
  return LEAGUE_CODES.map((code) => ({ code: code.toLowerCase() }));
}

export async function generateMetadata({ params }: PageProps<"/[lang]/league/[code]">): Promise<Metadata> {
  const { code } = await params;
  const upper = code.toUpperCase();
  if (!isLeagueCode(upper)) return {};
  const league = await getLeague(upper);
  return league ? { title: league.name } : {};
}

export default async function LeaguePage({ params }: PageProps<"/[lang]/league/[code]">) {
  const { lang, code } = await params;
  const upper = code.toUpperCase();
  if (!isLang(lang) || !isLeagueCode(upper)) notFound();
  const [league, leagues, rows, knockout] = await Promise.all([
    getLeague(upper),
    getLeagues(),
    getStandings(upper),
    getKnockout(upper),
  ]);
  if (!league) notFound();
  const dict = t(lang);

  return (
    <div className="page">
      <SiteHeader lang={lang} current="leagues" />
      <main className="container">
        <div className="page-head">
          <nav className="breadcrumb body-s muted" aria-label="Breadcrumb">
            <Link href={paths.overview(lang)}>{dict.nav.overview}</Link>
            <span aria-hidden="true">/</span>
            <span aria-current="page">{league.name}</span>
          </nav>
          <h1 className="display-xl">{league.name}</h1>
          <p className="muted" style={{ margin: 0 }}>
            {league.country[lang]} · {dict.matchday} {league.matchday} · {dict.season} {league.season}
          </p>
        </div>
        <LeagueChips leagues={leagues} current={league.code} lang={lang} />
        {league.sample && data.source !== "sample" && (
          <p className="notice body-s" role="status">
            {dict.sampleNotice}
          </p>
        )}
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <StandingsTable league={league} rows={rows} lang={lang} />
          <ZoneLegend lang={lang} kind={league.kind} />
          <p className="body-s muted" style={{ margin: 0 }}>
            {dict.table.legend}
          </p>
        </div>
        {league.kind === "cup" && <KnockoutBracket rounds={knockout} lang={lang} />}
      </main>
      <SiteFooter lang={lang} />
    </div>
  );
}
