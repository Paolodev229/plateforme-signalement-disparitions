import "server-only";
import { urlSite } from "@/lib/site";
import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";
import type { Database } from "@/lib/supabase/types";
export { normaliserCode } from "./code-avis";

export type StatutPublic = "recherche" | "retrouve";
export type AvisAffiche = Database["public"]["Views"]["avis_affichage"]["Row"];

/** Étiquettes de cache : à invalider (revalidateTag) quand un avis change. */
export const TAG_AVIS = "avis";
export const tagAvis = (code: string) => `avis-${code}`;

const COLONNES_CARTE =
  "id, code, nom_affiche, age, sexe, photo_path, photo_reduites, commune_nom, disparu_le, statut, confiance, retrouve_le" as const;

/** Même transformation que prive.normaliser côté base : minuscules, sans accents. */
export function normaliser(texte: string) {
  return texte.normalize("NFD").replace(/\p{Diacritic}/gu, "").replace(/œ/g, "oe").toLowerCase().trim();
}

/** Liste publique des avis, mise en cache quelques minutes. */
export async function listerAvis({ statut, recherche, limite }: { statut: StatutPublic; recherche: string; limite: number }) {
  "use cache";
  cacheLife("minutes");
  cacheTag(TAG_AVIS);

  let requete = createPublicClient()
    .from("avis_affichage")
    .select(COLONNES_CARTE)
    .eq("statut", statut)
    .order(statut === "retrouve" ? "retrouve_le" : "created_at", { ascending: false })
    .limit(limite + 1);

  const terme = normaliser(recherche).replace(/[%_\\]/g, "");
  if (terme) requete = requete.like("recherche", `%${terme}%`);

  const { data, error } = await requete;
  if (error) throw new Error(`Lecture des avis impossible : ${error.message}`);
  return { avis: data.slice(0, limite), encore: data.length > limite };
}

/** La dernière personne retrouvée, si elle l'a été il y a moins de « jours » jours. */
export async function dernierRetrouve(jours: number) {
  "use cache";
  cacheLife("minutes");
  cacheTag(TAG_AVIS);

  const depuis = new Date(Date.now() - jours * 86_400_000).toISOString();
  const { data, error } = await createPublicClient()
    .from("avis_affichage")
    .select(COLONNES_CARTE)
    .eq("statut", "retrouve")
    .gte("retrouve_le", depuis)
    .order("retrouve_le", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(`Lecture des avis impossible : ${error.message}`);
  return data ?? undefined;
}

/** Un avis public par sa référence courte (BJ-0418). null s'il n'existe pas ou n'est plus en ligne. */
export async function avisParCode(code: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag(TAG_AVIS, tagAvis(code));

  const { data, error } = await createPublicClient()
    .from("avis_affichage")
    .select("*")
    .eq("code", code)
    .in("statut", ["recherche", "retrouve"])
    .maybeSingle();
  if (error) throw new Error(`Lecture de l'avis impossible : ${error.message}`);
  return data;
}

/** Adresse publique d'un fichier du stockage « avis ». */
export function urlMedia(chemin: string) {
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/avis/${chemin
    .split("/")
    .map(encodeURIComponent)
    .join("/")}`;
}

/** Adresse publique courte d'un avis, pour le partage. */
export function urlAvis(code: string) {
  const site = urlSite();
  return `${site}/a/${code}`;
}

/**
 * Références des avis récents, pré-générés à la construction du site.
 * Les autres sont générés à la première visite puis gardés en cache.
 * Next.js exige au moins une valeur : « BJ-0000 » (page introuvable) si la base est vide ou injoignable.
 */
export async function codesRecents(nombre = 50): Promise<string[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(TAG_AVIS);
  try {
    const { data } = await createPublicClient()
      .from("avis")
      .select("code")
      .in("statut", ["recherche", "retrouve"])
      .order("created_at", { ascending: false })
      .limit(nombre);
    if (data?.length) return data.map((a) => a.code);
  } catch {
    // Base injoignable pendant la construction : on continue sans pré-génération.
  }
  return ["BJ-0000"];
}
