// Vérifie, avec la clé publique, ce qu'un visiteur anonyme obtient de l'API Supabase.
// Usage : npm run db:verifier-api
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
if (!url || !key) {
  console.error("NEXT_PUBLIC_SUPABASE_URL et NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY sont requises (.env.local).");
  process.exit(1);
}
const supabase = createClient(url, key, { auth: { persistSession: false } });

let echecs = 0;
const verifier = (libelle, ok, detail = "") => {
  console.log(`${ok ? "OK   " : "ÉCHEC"} ${libelle}${detail ? ` (${detail})` : ""}`);
  if (!ok) echecs++;
};

const avis = await supabase.from("avis").select("code, nom_affiche, statut, communes(nom)").order("created_at", { ascending: false });
verifier("le visiteur lit les avis publics", !avis.error && avis.data.length > 0, avis.error?.message ?? `${avis.data.length} avis`);
verifier("aucun avis retiré n'est visible", !avis.error && avis.data.every((a) => a.statut !== "retire"));
if (avis.data?.[0]) console.log("      exemple :", avis.data[0].code, avis.data[0].nom_affiche, "·", avis.data[0].communes?.nom);

for (const table of ["avis_prive", "profiles", "informations", "signalements", "journal"]) {
  const r = await supabase.from(table).select("*").limit(1);
  verifier(`la table ${table} est fermée au visiteur`, !!r.error || r.data.length === 0, r.error?.code ?? `${r.data.length} ligne`);
}

const rpc = await supabase.rpc("marquer_retrouve", { p_avis: "a0000000-0000-4000-8000-000000000001" });
verifier("le visiteur ne peut pas appeler une action", !!rpc.error, rpc.error?.code);

const communes = await supabase.from("communes").select("id", { count: "exact", head: true });
verifier("les 77 communes sont lisibles", communes.count === 77, `${communes.count}`);

process.exit(echecs ? 1 : 0);
