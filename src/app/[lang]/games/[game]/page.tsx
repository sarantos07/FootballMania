import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CrestQuiz } from "@/components/games/CrestQuiz";
import { FactQuiz } from "@/components/games/FactQuiz";
import { FreeKick } from "@/components/games/FreeKick";
import { HigherLower } from "@/components/games/HigherLower";
import { Juggle } from "@/components/games/Juggle";
import { Penalty } from "@/components/games/Penalty";
import { PlayerQuiz } from "@/components/games/PlayerQuiz";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import factsEl from "@/data/facts/el.json";
import factsEn from "@/data/facts/en.json";
import { BUILT_GAMES, isBuiltGame, type GameId } from "@/lib/games/catalog";
import { gameLeagues } from "@/lib/games/data";
import { gamePlayers } from "@/lib/games/players";
import { LANGS, isLang, t, type Lang } from "@/lib/i18n";
import { paths } from "@/lib/paths";

// The tables come from the cache, so wait for the whole page instead of a shell.
export const instant = false;

export function generateStaticParams() {
  return LANGS.flatMap((lang) => BUILT_GAMES.map((game) => ({ lang, game })));
}

export async function generateMetadata({ params }: PageProps<"/[lang]/games/[game]">): Promise<Metadata> {
  const { lang, game } = await params;
  return isLang(lang) && isBuiltGame(game) ? { title: t(lang).games.list[game].name } : {};
}

async function Game({ id, lang }: { id: GameId; lang: Lang }) {
  switch (id) {
    case "quiz": {
      const facts = (lang === "el" ? factsEl : factsEn).filter((f) => /\d/.test(f));
      return <FactQuiz facts={facts} lang={lang} />;
    }
    case "higher":
      return <HigherLower leagues={await gameLeagues(lang)} lang={lang} />;
    case "crest":
      return <CrestQuiz leagues={await gameLeagues(lang)} lang={lang} />;
    case "player":
      return <PlayerQuiz players={await gamePlayers(lang)} lang={lang} />;
    case "penalty":
      return <Penalty lang={lang} />;
    case "freekick":
      return <FreeKick lang={lang} />;
    case "juggle":
      return <Juggle lang={lang} />;
    default:
      notFound();
  }
}

export default async function GamePage({ params }: PageProps<"/[lang]/games/[game]">) {
  const { lang, game } = await params;
  if (!isLang(lang) || !isBuiltGame(game)) notFound();
  const dict = t(lang);
  return (
    <div className="page">
      <SiteHeader lang={lang} current="games" />
      <main className="container game-main">
        <nav className="breadcrumb body-s muted" aria-label="Breadcrumb">
          <Link href={paths.games(lang)}>{dict.games.title}</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{dict.games.list[game].name}</span>
        </nav>
        <Game id={game} lang={lang} />
      </main>
      <SiteFooter lang={lang} />
    </div>
  );
}
