import type { Metadata } from "next";
import { Inter, Literata, Playfair_Display } from "next/font/google";
import { notFound } from "next/navigation";
import { LANGS, isLang, t } from "@/lib/i18n";
import "../globals.css";

const sans = Inter({ variable: "--font-sans", subsets: ["latin", "latin-ext", "greek"] });
const serif = Literata({ variable: "--font-serif", subsets: ["latin", "latin-ext", "greek"], weight: ["500"] });
const logo = Playfair_Display({ variable: "--font-logo", subsets: ["latin"], weight: ["400"] });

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
    <html lang={lang} className={`${sans.variable} ${serif.variable} ${logo.variable}`}>
      <body>{children}</body>
    </html>
  );
}
