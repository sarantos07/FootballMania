import Link from "next/link";
import { data } from "@/lib/data";
import { t, type Lang } from "@/lib/i18n";
import { paths } from "@/lib/paths";
import { LangToggle } from "./LangToggle";

export function Logo({ lang }: { lang: Lang }) {
  return (
    <Link href={paths.overview(lang)} className="logo" aria-label="footballmania">
      <svg width="22" height="18" viewBox="0 0 22 18" aria-hidden="true">
        <rect x="0" y="1" width="22" height="2.4" rx="1.2" fill="var(--color-accent)" />
        <rect x="0" y="7.8" width="16" height="2.4" rx="1.2" fill="var(--color-accent)" />
        <rect x="0" y="14.6" width="10" height="2.4" rx="1.2" fill="var(--color-accent)" />
      </svg>
      <span className="logo__word">footballmania</span>
    </Link>
  );
}

export function SiteHeader({ lang, current }: { lang: Lang; current: "overview" | "leagues" }) {
  const dict = t(lang);
  return (
    <header className="site-header">
      <div className="container site-header__inner">
        <Logo lang={lang} />
        <nav className="site-header__nav label-m" aria-label={dict.nav.leagues}>
          <Link href={paths.overview(lang)} aria-current={current === "overview" ? "page" : undefined}>
            {dict.nav.overview}
          </Link>
          <Link href={paths.league(lang, "ENG")} aria-current={current === "leagues" ? "page" : undefined}>
            {dict.nav.leagues}
          </Link>
        </nav>
        <LangToggle lang={lang} label={dict.nav.language} />
      </div>
    </header>
  );
}

export function SiteFooter({ lang }: { lang: Lang }) {
  const dict = t(lang);
  const live = data.source === "highlightly";
  return <footer className="site-footer body-s muted">{live ? dict.footerLive : dict.footer}</footer>;
}
