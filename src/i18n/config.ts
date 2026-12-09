export const LOCALES = ["fr", "fon", "yo"] as const;
export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = "fr";

/**
 * Langues réellement proposées aux visiteurs.
 * Ajouter "fon" ou "yo" ici seulement quand leur fichier est traduit et relu.
 */
export const ACTIVE_LOCALES: readonly Locale[] = ["fr"];

/** Nom du cookie qui garde la langue choisie. */
export const LOCALE_COOKIE = "langue";

export function isActiveLocale(value: string | undefined): value is Locale {
  return !!value && (ACTIVE_LOCALES as readonly string[]).includes(value);
}

/** Valeur de l'attribut <html lang> pour chaque langue. */
export const HTML_LANG: Record<Locale, string> = {
  fr: "fr",
  fon: "fon",
  yo: "yo",
};

/** Langue annoncée dans les aperçus (og:locale, format langue_PAYS reconnu par Facebook). */
export const OG_LOCALE: Record<Locale, string | undefined> = {
  fr: "fr_FR",
  fon: undefined,
  yo: "yo_NG",
};
