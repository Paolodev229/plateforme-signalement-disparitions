import { normaliserCode } from "@/lib/code-avis";
import { afficheAvis } from "@/og/affiche";

/**
 * Image d'aperçu d'un avis : /apercu/BJ-0418.png (adresse courte, sans préfixe de langue,
 * pour que WhatsApp et Facebook la récupèrent sans redirection).
 * Le paramètre ?v= (date de mise à jour) change l'adresse quand l'avis change.
 */
export async function GET(_requete: Request, { params }: RouteContext<"/apercu/[fichier]">) {
  const { fichier } = await params;
  const code = fichier.endsWith(".png") ? normaliserCode(fichier.slice(0, -4)) : null;
  const image = code ? await afficheAvis(code) : null;
  if (!image) return new Response("Avis introuvable", { status: 404, headers: { "cache-control": "no-store" } });

  image.headers.set("cache-control", "public, max-age=600, s-maxage=3600, stale-while-revalidate=86400");
  return image;
}
