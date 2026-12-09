import "server-only";
import { cacheLife } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";

export type Commune = { id: number; nom: string; departement: string; departementNom: string };

/** Les 77 communes du Bénin avec leur département (référentiel, change rarement). */
export async function listerCommunes(): Promise<Commune[]> {
  "use cache";
  cacheLife("days");
  const { data, error } = await createPublicClient()
    .from("communes")
    .select("id, nom, departement, departements(nom)")
    .order("nom");
  if (error) throw new Error(`Lecture des communes impossible : ${error.message}`);
  return data.map((c) => ({
    id: c.id,
    nom: c.nom,
    departement: c.departement,
    departementNom: (c.departements as { nom: string } | null)?.nom ?? "",
  }));
}
