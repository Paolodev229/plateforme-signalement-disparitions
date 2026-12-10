"use server";

import { revalidateTag } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";
import { TAG_AVIS, normaliserCode } from "@/lib/avis";

/**
 * Après une publication : l'accueil et la liste sont rafraîchis (cache « avis »).
 * Appelable par n'importe qui : on ne rafraîchit que pour un avis réellement
 * publié dans les 10 dernières minutes, pour qu'on ne puisse pas vider le cache en boucle.
 */
export async function annoncerPublication(code: string) {
  const ref = normaliserCode(code);
  if (!ref) return;
  const { data } = await createPublicClient()
    .from("avis")
    .select("created_at")
    .eq("code", ref)
    .eq("statut", "recherche")
    .maybeSingle();
  if (!data || Date.now() - Date.parse(data.created_at) > 10 * 60_000) return;
  revalidateTag(TAG_AVIS, "max");
}

/**
 * Après un changement fait par la famille (retrouvé, vérification demandée, photo
 * ajoutée) : rafraîchit l'accueil et la fiche. Même garde-fou que ci-dessus :
 * seulement pour un avis public modifié dans les 10 dernières minutes.
 */
export async function annoncerChangement(code: string) {
  const ref = normaliserCode(code);
  if (!ref) return;
  const { data } = await createPublicClient().from("avis").select("updated_at").eq("code", ref).maybeSingle();
  if (!data || Date.now() - Date.parse(data.updated_at) > 10 * 60_000) return;
  revalidateTag(TAG_AVIS, "max");
}
