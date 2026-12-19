import { notFound } from "next/navigation";
import { LeagueCard, MoreLeagues } from "@/components/football";
import { HeroTitle, LeaderTicker } from "@/components/Hero";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { getLeagues, getStandings } from "@/lib/data/queries";
import { formatDate, isLang, t } from "@/lib/i18n";

export default async function OverviewPage({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const dict = t(lang);
  const leagues = await getLeagues();
  const tables = await Promise.all(leagues.map((l) => getStandings(l.code)));
  const updatedAt = leagues.map((l) => l.updatedAt).sort().at(-1);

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
          <LeaderTicker leagues={leagues} tables={tables} lang={lang} />
        </div>
        <div className="league-grid">
          {leagues.map((league, i) => (
            <LeagueCard key={league.code} league={league} top={tables[i].slice(0, 3)} lang={lang} />
          ))}
        </div>
        <MoreLeagues lang={lang} />
      </main>
      <SiteFooter lang={lang} />
    </div>
  );
}
