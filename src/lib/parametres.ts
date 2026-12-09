import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";

export const TAG_PARAMETRES = "parametres";

// Valeurs de secours si la table ne répond pas (liste ARCEP, à faire confirmer par la police).
const PAR_DEFAUT = { police: "117", brigadeMineurs: "160" };
const valide = (v: unknown): v is string => typeof v === "string" && /^[0-9]{2,15}$/.test(v);

/** Numéros d'urgence, modifiables dans la table « parametres » sans redéployer (pris en compte en quelques minutes). */
export async function numerosUrgence() {
  "use cache";
  cacheLife("minutes");
  cacheTag(TAG_PARAMETRES);

  const { data } = await createPublicClient()
    .from("parametres")
    .select("cle, valeur")
    .in("cle", ["numero_police", "numero_brigade_mineurs"]);
  const lire = (cle: string) => data?.find((p) => p.cle === cle)?.valeur;
  const police = lire("numero_police");
  const mineurs = lire("numero_brigade_mineurs");
  return {
    police: valide(police) ? police : PAR_DEFAUT.police,
    brigadeMineurs: valide(mineurs) ? mineurs : PAR_DEFAUT.brigadeMineurs,
  };
}
