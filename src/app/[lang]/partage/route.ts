import { after } from "next/server";
import { headers } from "next/headers";
import { isActiveLocale, DEFAULT_LOCALE } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import { avisParCode, normaliserCode, urlAvis } from "@/lib/avis";
import { mesurer } from "@/lib/mesure";
import { texteDePartage } from "@/lib/partage-texte";

const SOURCES = new Set(["accueil", "fiche", "confirmation", "mes-avis"]);

/**
 * Bouton « Partager sur WhatsApp » : compte le partage (côté serveur, sans cookie),
 * puis ouvre WhatsApp avec le message de l'avis, écrit ici à partir de son code.
 * La destination est toujours wa.me : aucune redirection ouverte, aucun texte libre.
 */
export async function GET(request: Request, { params }: RouteContext<"/[lang]/partage">) {
  const { lang } = await params;
  const langue = isActiveLocale(lang) ? lang : DEFAULT_LOCALE;
  const query = new URL(request.url).searchParams;
  const source = query.get("source") ?? "";
  const code = normaliserCode(query.get("code") ?? "");
  const [t, avis] = await Promise.all([getDictionary(langue), code ? avisParCode(code) : null]);
  // Avis tout juste publié et pas encore dans le cache : le lien seul suffit.
  const texte = avis ? texteDePartage(avis, t, langue) : code ? urlAvis(code) : "";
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
