import type { LeagueCode } from "./data/types";
import type { Lang } from "./i18n";

export const paths = {
  overview: (lang: Lang) => `/${lang}`,
  league: (lang: Lang, code: LeagueCode) => `/${lang}/league/${code.toLowerCase()}`,
  team: (lang: Lang, code: LeagueCode, slug: string) => `/${lang}/league/${code.toLowerCase()}/${slug}`,
};
