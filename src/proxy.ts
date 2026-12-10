import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";
import { estVisitePage, mesureActive, mesurer } from "@/lib/mesure";
import { normaliserCode } from "@/lib/code-avis";
import { avisEnLigne } from "@/lib/existence-avis";
import { ACTIVE_LOCALES, DEFAULT_LOCALE, LOCALES, LOCALE_COOKIE, isActiveLocale } from "@/i18n/config";

/**
 * Les adresses publiques n'ont pas de préfixe de langue (liens courts à partager).
 * On réécrit en interne /a/BJ-0418 → /fr/a/BJ-0418 selon le cookie « langue »,
 * puis selon la langue du navigateur, sinon le français.
 */
export async function proxy(request: NextRequest, event: NextFetchEvent) {
  const reponse = await router(request);
  // Mesure d'audience côté serveur, après la réponse (voir src/lib/mesure.ts).
  const introuvable = reponse.headers
    .get("x-middleware-rewrite")
    ?.includes("_avis-introuvable");
  if (
    mesureActive() &&
    request.nextUrl.pathname !== "/partage" &&
    reponse.status < 300 &&
    !introuvable &&
    !reponse.headers.get("location") &&
    estVisitePage(request.headers, request.method)
  ) {
    const { pathname, searchParams } = request.nextUrl;
    const statut = searchParams.get("statut");
    event.waitUntil(
      mesurer("$pageview", request.headers, {
        $pathname: pathname,
        $current_url: `${request.nextUrl.origin}${pathname}${statut ? `?statut=${statut}` : ""}`,
        langue: pickLocale(request),
      }),
    );
  }
  return reponse;
}

async function router(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Une adresse qui porte déjà un préfixe est ramenée à l'adresse courte.
  const prefix = LOCALES.find((l) => pathname === `/${l}` || pathname.startsWith(`/${l}/`));
  if (prefix) {
    const url = request.nextUrl.clone();
    url.pathname = pathname.slice(prefix.length + 1) || "/";
    return NextResponse.redirect(url);
  }

  // Référence d'avis saisie à la main (/a/bj-418, /a/BJ%20418) → adresse canonique /a/BJ-0418.
  const avis = /^\/a\/([^/]+)(\/.*)?$/.exec(pathname);
  if (avis) {
    const canonique = normaliserCode(avis[1]);
    if (canonique && canonique !== avis[1]) {
      const url = request.nextUrl.clone();
      url.pathname = `/a/${canonique}${avis[2] ?? ""}`;
      return NextResponse.redirect(url, 308);
    }
  }

  const lang = pickLocale(request);

  // Avis retiré ou inconnu : vrai code 404 pour tous les clients (navigateurs, curl, robots).
  if (avis && (!normaliserCode(avis[1]) || (await avisEnLigne(avis[1])) === false)) {
    const url = request.nextUrl.clone();
    // Adresse sans page : Next.js répond par la page « introuvable » avec un vrai 404
    // (un statut posé sur une réécriture vers une page pré-rendue serait ignoré).
    url.pathname = `/${lang}/_avis-introuvable`;
    url.search = "";
    return NextResponse.rewrite(url);
  }

  const url = request.nextUrl.clone();
  url.pathname = `/${lang}${pathname === "/" ? "" : pathname}`;
  return NextResponse.rewrite(url);
}

function pickLocale(request: NextRequest) {
  const fromCookie = request.cookies.get(LOCALE_COOKIE)?.value;
  if (isActiveLocale(fromCookie)) return fromCookie;

  const accepted = request.headers.get("accept-language") ?? "";
  for (const part of accepted.split(",")) {
    const code = part.split(";")[0].trim().toLowerCase().split("-")[0];
    if (isActiveLocale(code)) return code;
  }
  return ACTIVE_LOCALES.includes(DEFAULT_LOCALE) ? DEFAULT_LOCALE : ACTIVE_LOCALES[0];
}

export const config = {
  // Ni les fichiers internes, ni les fichiers statiques (icônes, manifeste, images…).
  matcher: ["/((?!_next/|api/|icons/|manifest.webmanifest|icon|apple-icon|favicon|robots.txt|sitemap.xml|.*\\.[a-z0-9]+$).*)"],
};
