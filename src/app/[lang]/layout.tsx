import type { Metadata } from "next";
import { Manrope, Sofia_Sans_Condensed } from "next/font/google";
import { notFound } from "next/navigation";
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
    <html lang={lang} className={`${sans.variable} ${display.variable}`}>
      <body>{children}</body>
    </html>
  );
}
