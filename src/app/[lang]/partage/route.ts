import { after } from "next/server";
import { headers } from "next/headers";
import { mesurer } from "@/lib/mesure";
import { normaliserCode } from "@/lib/code-avis";

const SOURCES = new Set(["accueil", "fiche", "confirmation", "mes-avis"]);

/**
 * Bouton « Partager sur WhatsApp » : compte le partage (côté serveur, sans cookie),
 * puis ouvre WhatsApp avec le message. La destination est toujours wa.me : aucune
 * redirection ouverte vers un autre site.
 */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const texte = (params.get("texte") ?? "").slice(0, 2000);
  const source = params.get("source") ?? "";
  const code = normaliserCode(params.get("code") ?? "");
  const entetes = await headers();
  after(() =>
    mesurer("partage_whatsapp", entetes, {
      source: SOURCES.has(source) ? source : "autre",
      code,
    }),
  );
  return new Response(null, {
    status: 302,
    headers: {
      location: `https://wa.me/?text=${encodeURIComponent(texte)}`,
      "cache-control": "no-store",
      "x-robots-tag": "noindex",
    },
  });
}
