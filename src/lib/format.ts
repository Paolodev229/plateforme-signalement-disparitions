import type { Dictionary } from "@/i18n/get-dictionary";
import type { Locale } from "@/i18n/config";

const FUSEAU = "Africa/Porto-Novo";
// Le fon et le yoruba ne sont pas toujours connus des navigateurs : dates en français.
const LOCALE_DATES: Record<Locale, string> = { fr: "fr-FR", fon: "fr-FR", yo: "fr-FR" };

/** « 1 décembre » → « 1er décembre » (usage français). */
const premier = (texte: string) => texte.replace(/(^|\s)1 (?=\p{L})/u, "$11er ");

/** « samedi 5 décembre 2026 » */
export function dateLongue(iso: string, locale: Locale) {
  return premier(new Intl.DateTimeFormat(LOCALE_DATES[locale], {
    weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: FUSEAU,
  }).format(new Date(iso)));
}

/** « 5 décembre 2026 » */
export function dateCourte(iso: string, locale: Locale) {
  return premier(new Intl.DateTimeFormat(LOCALE_DATES[locale], {
    day: "numeric", month: "long", year: "numeric", timeZone: FUSEAU,
  }).format(new Date(iso)));
}

/** « vers 17 h 30 » */
export function heure(iso: string, locale: Locale) {
  const parts = new Intl.DateTimeFormat(LOCALE_DATES[locale], {
    hour: "2-digit", minute: "2-digit", hour12: false, timeZone: FUSEAU,
  }).formatToParts(new Date(iso));
  const h = Number(parts.find((p) => p.type === "hour")?.value);
  const m = parts.find((p) => p.type === "minute")?.value ?? "00";
  // Espaces insécables : « 12 h 48 » ne se coupe jamais en fin de ligne.
  return m === "00" ? `${h}\u00a0h` : `${h}\u00a0h\u00a0${m}`;
}

export type Genre = "feminin" | "masculin" | "inconnu";
export const genre = (sexe: string | null): Genre =>
  sexe === "feminin" || sexe === "masculin" ? sexe : "inconnu";

/** « 14 ans · fille » */
export function agePersonne(t: Dictionary, age: number | null, sexe: string | null) {
  const ageTxt = age == null ? t.personne.ageInconnu : t.personne.age.replace("{age}", String(age));
  const mineur = age != null && age < 18;
  const qui =
    sexe === "feminin" ? (mineur ? t.personne.fille : t.personne.femme)
    : sexe === "masculin" ? (mineur ? t.personne.garcon : t.personne.homme)
    : null;
  return qui ? `${ageTxt} · ${qui}` : ageTxt;
}
