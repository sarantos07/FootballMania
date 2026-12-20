/**
 * Country flags (flag-icons, MIT, in public/flags) and league logos (in
 * public/leagues) for the competitions. Local files: they cost no API requests.
 */
import type { LeagueCode } from "@/lib/data/types";

const FLAGS: Partial<Record<LeagueCode, string>> = {
  ENG: "gb-eng", ITA: "it", ESP: "es", GER: "de", FRA: "fr", POR: "pt", BEL: "be", NED: "nl", TUR: "tr", GRE: "gr",
  ALB: "al", AND: "ad", ARM: "am", AUT: "at", AZE: "az", BLR: "by", BIH: "ba", BUL: "bg", CRO: "hr", CYP: "cy",
  CZE: "cz", DEN: "dk", EST: "ee", FRO: "fo", FIN: "fi", GEO: "ge", GIB: "gi", HUN: "hu", ISL: "is", ISR: "il",
  KAZ: "kz", KOS: "xk", LVA: "lv", LTU: "lt", LUX: "lu", MLT: "mt", MDA: "md", MNE: "me", MKD: "mk", NIR: "gb-nir",
  NOR: "no", POL: "pl", IRL: "ie", ROU: "ro", RUS: "ru", SMR: "sm", SCO: "gb-sct", SRB: "rs", SVK: "sk", SVN: "si",
  SWE: "se", SUI: "ch", UKR: "ua", WAL: "gb-wls",
};

/** Leagues without a logo file (none found that was reliable). */
const NO_LOGO = new Set<LeagueCode>(["GIB"]);

/** The country's flag; nothing for the UEFA competitions. */
export function Flag({ code }: { code: LeagueCode }) {
  const file = FLAGS[code];
  if (!file) return null;
  // eslint-disable-next-line @next/next/no-img-element -- small local SVGs
  return <img className="flag" src={`/flags/${file}.svg`} alt="" width={20} height={15} loading="lazy" decoding="async" />;
}

/** Flag and code, e.g. [flag] ITA. */
export function CodeMark({ code, className = "" }: { code: LeagueCode; className?: string }) {
  return (
    <span className={`code-mark ${className}`}>
      <Flag code={code} />
      {code}
    </span>
  );
}

/** The league's logo on a small cream tile; the code when there is no logo. */
export function LeagueLogo({ code, size = "m" }: { code: LeagueCode; size?: "s" | "m" | "l" }) {
  return (
    <span className={`league-logo league-logo--${size}`} aria-hidden="true">
      {NO_LOGO.has(code) ? (
        <span className="label-s">{code}</span>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element -- small local PNGs
        <img src={`/leagues/${code.toLowerCase()}.png`} alt="" loading="lazy" decoding="async" />
      )}
    </span>
  );
}
