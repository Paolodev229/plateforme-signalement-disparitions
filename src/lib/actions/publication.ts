"use server";

import { revalidateTag } from "next/cache";
import { headers } from "next/headers";
import { after } from "next/server";
import { mesurer } from "@/lib/mesure";
import { createPublicClient } from "@/lib/supabase/public";
import { createClient } from "@/lib/supabase/server";
import { TAG_AVIS, normaliserCode } from "@/lib/avis";

/**
 * Garde-fou contre les appels en boucle : au plus un rafraîchissement par avis et par
 * minute (mémoire de l'instance serveur, qui suffit à casser une boucle).
 */
const derniersAppels = new Map<string, number>();
function tropTot(cle: string) {
  const maintenant = Date.now();
  if (maintenant - (derniersAppels.get(cle) ?? 0) < 60_000) return true;
  if (derniersAppels.size > 1000) derniersAppels.clear();
  derniersAppels.set(cle, maintenant);
  return false;
}

/**
 * Après une publication : l'accueil et la liste sont rafraîchis (cache « avis »).
 * Appelable par n'importe qui : on ne rafraîchit que pour un avis réellement
 * publié dans les 10 dernières minutes, pour qu'on ne puisse pas vider le cache en boucle.
 */
export async function annoncerPublication(code: string) {
  const ref = normaliserCode(code);
  if (!ref || tropTot(`publication:${ref}`)) return;
  const { data } = await createPublicClient()
    .from("avis")
    .select("created_at")
    .eq("code", ref)
    .eq("statut", "recherche")
    .maybeSingle();
  if (!data || Date.now() - Date.parse(data.created_at) > 10 * 60_000) return;
  revalidateTag(TAG_AVIS, "max");
  const entetes = await headers();
  after(() => mesurer("avis_publie", entetes, { code: ref }));
}

/**
 * Après un changement fait par la famille (retrouvé, vérification demandée, photo
 * ajoutée), la modération (retrait, remise en ligne) ou un commissariat (badge) :
 * rafraîchit l'accueil et la fiche. Même garde-fou que ci-dessus : seulement pour
 * un avis modifié dans les 10 dernières minutes. La lecture se fait avec la session
 * de la personne, pour que la modération voie aussi un avis qu'elle vient de retirer.
 */
export async function annoncerChangement(code: string) {
  const ref = normaliserCode(code);
  if (!ref || tropTot(`changement:${ref}`)) return;
  const { data } = await (await createClient()).from("avis").select("updated_at").eq("code", ref).maybeSingle();
  if (!data || Date.now() - Date.parse(data.updated_at) > 10 * 60_000) return;
  revalidateTag(TAG_AVIS, "max");
}
