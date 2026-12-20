import Link from "next/link";
import { data } from "@/lib/data";
import { t, type Lang } from "@/lib/i18n";
import { paths } from "@/lib/paths";
import { LangToggle } from "./LangToggle";
import { Search } from "./Search";
import { Goal } from "./pitch/Goal";
import { PitchLines } from "./pitch/Lines";

export function Logo({ lang }: { lang: Lang }) {
  return (
    <Link href={paths.overview(lang)} className="logo" aria-label="footballmania">
      <span aria-hidden="true">
        football<b>mania</b>
      </span>
    </Link>
  );
}

export function SiteHeader({ lang, current }: { lang: Lang; current: "overview" | "leagues" | "games" }) {
  const dict = t(lang);
  return (
    <header className="site-header">
      <div className="site-header__inner">
        <Logo lang={lang} />
        <nav className="site-header__nav label-m" aria-label={dict.nav.leagues}>
          <Link href={paths.overview(lang)} aria-current={current === "overview" ? "page" : undefined}>
            {dict.nav.overview}
          </Link>
          <Link href={paths.league(lang, "ENG")} aria-current={current === "leagues" ? "page" : undefined}>
            {dict.nav.leagues}
          </Link>
          <Link href={paths.games(lang)} aria-current={current === "games" ? "page" : undefined}>
            {dict.nav.games}
          </Link>
        </nav>
        {/* The nav is hidden on phones: the games keep a small button there. */}
        <Link href={paths.games(lang)} className="games-button label-m" aria-label={dict.nav.games}>
          🎮
        </Link>
        <Search lang={lang} labels={dict.search} />
        <LangToggle lang={lang} label={dict.nav.language} />
      </div>
    </header>
  );
}

export function SiteFooter({ lang }: { lang: Lang }) {
  const dict = t(lang);
  const live = data.source !== "sample";
  const sources = data.source.split("+").map((s) => (s === "football-data" ? "football-data.org" : "Highlightly")).join(", ");
  return (
    <>
      <PitchLines />
      <Goal side="bottom" />
      <footer className="site-footer body-s muted">{live ? dict.footerLive.replace("{sources}", sources) : dict.footer}</footer>
    </>
  );
}
