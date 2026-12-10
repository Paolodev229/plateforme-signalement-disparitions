/**
 * Mesure d'audience PostHog, entièrement côté serveur : aucun JavaScript envoyé au
 * téléphone, aucun cookie, aucun identifiant stocké chez la personne.
 *
 * - Visiteur : empreinte du jour = SHA-256(sel + jour + adresse IP + navigateur), tronquée.
 *   Elle change chaque jour : on compte des visiteurs du jour, sans suivre personne dans le temps.
 * - L'adresse IP n'est jamais envoyée à PostHog (géolocalisation désactivée) ; seul le pays
 *   donné par l'hébergeur (Vercel) est transmis.
 * - Pas de profil de personne côté PostHog ($process_person_profile: false).
 * Sans NEXT_PUBLIC_POSTHOG_KEY, rien n'est envoyé (local, site de test).
 */
const CLE = process.env.NEXT_PUBLIC_POSTHOG_KEY;
const HOTE = process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://eu.i.posthog.com";
const SEL = process.env.MESURE_SEL || CLE || "";

export const mesureActive = () => !!CLE;

/** Robots et aperçus de liens (WhatsApp, Facebook…) : pas des visites. */
const ROBOT =
  /bot|crawl|spider|slurp|facebookexternalhit|whatsapp|telegram|preview|curl|wget|python|headless|lighthouse/i;

type Entete = { get(nom: string): string | null };

export async function empreinte(entetes: Entete): Promise<string> {
  const ip = (entetes.get("x-forwarded-for") ?? "").split(",")[0].trim();
  const jour = new Date().toISOString().slice(0, 10);
  const donnees = new TextEncoder().encode(
    `${SEL}|${jour}|${ip}|${entetes.get("user-agent") ?? ""}`,
  );
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", donnees));
  return Array.from(hash.slice(0, 16), (o) =>
    o.toString(16).padStart(2, "0"),
  ).join("");
}

/** Envoie un événement. Ne lève jamais d'erreur : la mesure ne doit rien casser. */
export async function mesurer(
  evenement: string,
  entetes: Entete,
  proprietes: Record<string, string | number | boolean | null> = {},
): Promise<void> {
  if (!CLE) return;
  const ua = entetes.get("user-agent") ?? "";
  if (!ua || ROBOT.test(ua)) return;
  try {
    await fetch(`${HOTE}/i/v0/e/`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        api_key: CLE,
        event: evenement,
        distinct_id: await empreinte(entetes),
        properties: {
          ...proprietes,
          pays: entetes.get("x-vercel-ip-country"),
          mobile: /Mobi|Android/i.test(ua),
          $process_person_profile: false,
          $geoip_disable: true,
          $lib: "serveur",
        },
      }),
      signal: AbortSignal.timeout(3000),
    });
  } catch {
    // Mesure perdue : sans conséquence.
  }
}

/**
 * Vraie visite d'une page : chargement complet d'une page HTML (cas des liens ouverts
 * depuis WhatsApp), pas un préchargement. Les navigations internes de Next ne sont pas
 * comptées : Next retire ses en-têtes internes avant le proxy, on ne peut pas les
 * distinguer d'un préchargement.
 */
export function estVisitePage(entetes: Entete, methode: string) {
  return (
    methode === "GET" &&
    entetes.get("purpose") !== "prefetch" &&
    entetes.get("sec-purpose")?.includes("prefetch") !== true &&
    (entetes.get("accept") ?? "").includes("text/html")
  );
}
