"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Lang } from "@/lib/i18n";

const OPTIONS: Array<{ lang: Lang; label: string }> = [
  { lang: "el", label: "ΕΛ" },
  { lang: "en", label: "EN" },
];

/** Switches language while staying on the same page (/el/... ⇄ /en/...). */
export function LangToggle({ lang, label }: { lang: Lang; label: string }) {
  const pathname = usePathname() ?? `/${lang}`;
  const rest = pathname.replace(/^\/(el|en)(?=\/|$)/, "");

  return (
    <nav className="lang-toggle label-m" aria-label={label}>
      {OPTIONS.map((o) => (
        <Link
          key={o.lang}
          href={`/${o.lang}${rest}`}
          hrefLang={o.lang}
          lang={o.lang}
          aria-current={o.lang === lang ? "true" : undefined}
        >
          {o.label}
        </Link>
      ))}
    </nav>
  );
}
