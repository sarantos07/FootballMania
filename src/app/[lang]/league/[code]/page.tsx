import type { Metadata } from "next";
import Link from "next/link";
import { Flag, LeagueLogo } from "@/components/LeagueMarks";
import { notFound } from "next/navigation";
import { KnockoutBracket, LeagueChips, MoreLeagues, StandingsTable, ZoneLegend } from "@/components/football";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { FEATURED_CODES, data, isLeagueCode } from "@/lib/data";
import { getKnockout, getLeague, getStandings } from "@/lib/data/queries";
import { isLang, t } from "@/lib/i18n";
import { paths } from "@/lib/paths";

// The featured league pages are prerendered (both languages) and the other top
// flights render once per cache period, so there is nothing worth streaming:
// let navigation wait for the full page instead of a shell.
export const instant = false;

export function generateStaticParams() {
  // The other top flights render on first visit: prerendering them would cost
  // ~44 API requests per build.
  return FEATURED_CODES.map((code) => ({ code: code.toLowerCase() }));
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
  const [league, rows, knockout] = await Promise.all([
    getLeague(upper),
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
          <div className="league-title">
            <LeagueLogo code={league.code} size="l" />
            <h1 className="display-xl">{league.name}</h1>
          </div>
          <p className="muted league-subtitle" style={{ margin: 0 }}>
            <Flag code={league.code} />
            {league.country[lang]}
            {league.matchday > 0 && ` · ${dict.matchday} ${league.matchday}`} · {dict.season} {league.season}
          </p>
        </div>
        <LeagueChips current={league.code} lang={lang} />
        <MoreLeagues lang={lang} current={league.code} collapsible />
        {league.sample && data.source !== "sample" && (
          <p className="notice body-s" role="status">
            {dict.sampleNotice}
          </p>
        )}
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <StandingsTable league={league} rows={rows} lang={lang} />
          {rows.some((r) => r.zone) && <ZoneLegend lang={lang} kind={league.kind} />}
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
