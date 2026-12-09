/**
 * Adresse publique du site et indexation.
 *
 * - NEXT_PUBLIC_SITE_URL si elle est définie ; sinon, sur Vercel, l'adresse de production
 *   du projet (variable système VERCEL_PROJECT_PRODUCTION_URL) ; sinon localhost.
 * - Le site n'est indexé par les moteurs de recherche que si SITE_INDEXABLE=true
 *   (à définir seulement sur le projet de production, à l'étape 9).
 */
export function urlSite(): string {
  const explicite = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (explicite) return explicite.replace(/\/$/, "");
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (vercel) return `https://${vercel}`;
  return "http://localhost:3000";
}

export const SITE_INDEXABLE = process.env.SITE_INDEXABLE === "true";
