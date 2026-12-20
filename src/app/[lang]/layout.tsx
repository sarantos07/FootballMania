import type { Metadata } from "next";
import { Manrope, Sofia_Sans_Condensed } from "next/font/google";
import { notFound } from "next/navigation";
import { ViewTransition } from "react";
import { hasGeminiKey } from "@/lib/ai/gemini";
import "lenis/dist/lenis.css";
import { Ballzy } from "@/components/ballzy/Ballzy";
import { Effects } from "@/components/Effects";
import { AdBoards } from "@/components/pitch/Boards";
import { Goal } from "@/components/pitch/Goal";
import { Stand } from "@/components/pitch/Stand";
import { LANGS, isLang, t } from "@/lib/i18n";
import "../globals.css";

const sans = Manrope({ variable: "--font-sans", subsets: ["latin", "latin-ext", "greek"] });
const display = Sofia_Sans_Condensed({ variable: "--font-display", subsets: ["latin", "latin-ext", "greek"] });

export function generateStaticParams() {
  return LANGS.map((lang) => ({ lang }));
}

export async function generateMetadata({ params }: LayoutProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const dict = t(lang);
  return {
    title: { default: dict.meta.title, template: "%s · footballmania" },
    description: dict.meta.description,
    alternates: { languages: { el: "/el", en: "/en" } },
  };
}

export default async function RootLayout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  return (
    // suppressHydrationWarning: the inline script below adds the "motion" class before React hydrates.
    <html lang={lang} className={`${sans.variable} ${display.variable}`} suppressHydrationWarning>
      <head>
        {/* Before first paint, so scroll-reveal content starts hidden instead of flashing. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `matchMedia("(prefers-reduced-motion: reduce)").matches||document.documentElement.classList.add("motion")`,
          }}
        />
      </head>
      <body>
        <Goal side="top" />
        <AdBoards />
        <Stand />
        <ViewTransition name="page">{children}</ViewTransition>
        <Ballzy lang={lang} ai={hasGeminiKey()} />
        <Effects />
      </body>
    </html>
  );
}
