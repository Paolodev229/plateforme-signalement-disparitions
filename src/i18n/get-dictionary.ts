import "server-only";
import fr from "./messages/fr.json";
import type { Locale } from "./config";

export type Dictionary = typeof fr;

type DeepPartial<T> = { [K in keyof T]?: T[K] extends object ? DeepPartial<T[K]> : T[K] };

const loaders: Record<Locale, () => Promise<DeepPartial<Dictionary>>> = {
  fr: async () => fr,
  fon: () => import("./messages/fon.json").then((m) => m.default as DeepPartial<Dictionary>),
  yo: () => import("./messages/yo.json").then((m) => m.default as DeepPartial<Dictionary>),
};

/** Complète une traduction partielle avec le français, clé par clé. */
function withFallback<T extends object>(base: T, partial: DeepPartial<T> | undefined): T {
  if (!partial) return base;
  const out = { ...base } as Record<string, unknown>;
  for (const [key, value] of Object.entries(partial)) {
    const baseValue = (base as Record<string, unknown>)[key];
    if (value && typeof value === "object" && baseValue && typeof baseValue === "object") {
      out[key] = withFallback(baseValue as object, value as DeepPartial<object>);
    } else if (typeof value === "string" && value.trim() !== "") {
      out[key] = value;
    }
  }
  return out as T;
}

export async function getDictionary(locale: Locale): Promise<Dictionary> {
  if (locale === "fr") return fr;
  return withFallback(fr, await loaders[locale]());
}

/** Remplace les {variables} d'un texte : format("{age} ans", { age: 12 }). */
export function format(text: string, values: Record<string, string | number>): string {
  return text.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in values ? String(values[name]) : match,
  );
}
