/**
 * Vérification rapide qu'un avis est en ligne, utilisée par le proxy AVANT le rendu :
 * c'est le seul moyen de renvoyer un vrai code 404 avec Cache Components (une fois
 * la page commencée, le code 200 est déjà envoyé).
 *
 * Petit cache en mémoire par instance de serveur : un avis retiré disparaît
 * en au plus EN_LIGNE_MS, un avis tout juste publié apparaît en au plus ABSENT_MS.
 */
const EN_LIGNE_MS = 60_000;
const ABSENT_MS = 15_000;
const DELAI_MAX_MS = 1_500;
const TAILLE_MAX = 5_000;

const memoire = new Map<string, { enLigne: boolean; expire: number }>();

/** true / false, ou null si la base n'a pas répondu (on laisse alors la page décider). */
export async function avisEnLigne(code: string): Promise<boolean | null> {
  const maintenant = Date.now();
  const connu = memoire.get(code);
  if (connu && connu.expire > maintenant) return connu.enLigne;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const cle = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !cle) return null;

  try {
    const reponse = await fetch(
      `${url}/rest/v1/avis?select=code&code=eq.${encodeURIComponent(code)}&statut=in.(recherche,retrouve)&limit=1`,
      { headers: { apikey: cle, accept: "application/json" }, signal: AbortSignal.timeout(DELAI_MAX_MS), cache: "no-store" },
    );
    if (!reponse.ok) return null;
    const lignes = (await reponse.json()) as unknown[];
    const enLigne = lignes.length > 0;
    if (memoire.size >= TAILLE_MAX) memoire.clear();
    memoire.set(code, { enLigne, expire: maintenant + (enLigne ? EN_LIGNE_MS : ABSENT_MS) });
    return enLigne;
  } catch {
    return null;
  }
}
