import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { GameIcon, RecordText } from "@/components/games/GameBits";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { GAMES } from "@/lib/games/catalog";
import { isLang, t } from "@/lib/i18n";
import { paths } from "@/lib/paths";

export async function generateMetadata({ params }: PageProps<"/[lang]/games">): Promise<Metadata> {
  const { lang } = await params;
  return isLang(lang) ? { title: t(lang).games.title } : {};
}

export default async function GamesPage({ params }: PageProps<"/[lang]/games">) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const dict = t(lang);
  return (
    <div className="page">
      <SiteHeader lang={lang} current="games" />
      <main className="container">
        <div className="page-head">
          <h1 className="display-xl">{dict.games.title}</h1>
          <p className="muted" style={{ margin: 0 }}>
            {dict.games.subtitle}
          </p>
        </div>
        <div className="league-grid">
          {GAMES.map((g) => {
            const body = (
              <>
                <div className="league-card__top">
                  <GameIcon id={g.id} />
                  <div className="league-card__titles">
                    <h2 className="heading-m">{dict.games.list[g.id].name}</h2>
                    {g.built ? <RecordText id={g.id} lang={lang} /> : <span className="body-s muted">{dict.games.soon}</span>}
                  </div>
                </div>
                <p className="body-s muted" style={{ margin: 0 }}>
                  {dict.games.list[g.id].text}
                </p>
              </>
            );
            return g.built ? (
              <Link key={g.id} href={paths.game(lang, g.id)} className="card league-card">
                {body}
              </Link>
            ) : (
              <div key={g.id} className="card game-card--soon">
                {body}
              </div>
            );
          })}
        </div>
      </main>
      <SiteFooter lang={lang} />
    </div>
  );
}
