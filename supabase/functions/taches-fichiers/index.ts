// Tâche des fichiers (Supabase Edge Function), appelée toutes les 10 minutes par
// pg_cron (prive.lancer_taches_fichiers) avec un secret partagé.
//
// Exécute la file « taches_fichiers » remplie par la base :
// - archiver : avis retiré → photo (et versions réduites) et message vocal vont
//   dans le stockage privé « archives », lisible par la modération ;
// - restaurer : avis remis en ligne → retour dans le stockage public « avis » ;
// - retirer_photo_retrouve : 7 jours après « retrouvé », la photo publique va aux archives.
// Seul un fichier rangé dans le dossier du déclarant de l'avis est déplacé.
// Ensuite, les fichiers orphelins (publication abandonnée depuis plus d'un jour)
// du stockage « avis » sont supprimés. La clé de service ne quitte jamais Supabase.
import { createClient } from "npm:@supabase/supabase-js@2";

const MAX_TENTATIVES = 5;
const PAR_PASSAGE = 20;

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false },
});

type Avis = {
  id: string;
  photo_path: string | null;
  photo_reduites: boolean;
  description_audio_path: string | null;
  fictif: boolean;
  avis_prive: { declarant_id: string } | null;
};

/** Photo, versions réduites et, si demandé, message vocal d'un avis. */
function fichiers(a: Avis, avecAudio: boolean) {
  const liste: string[] = [];
  if (a.photo_path) {
    liste.push(a.photo_path);
    if (a.photo_reduites) {
      const base = a.photo_path.replace(/\.[a-z0-9]+$/i, "");
      liste.push(`${base}-480.webp`, `${base}-240.webp`);
    }
  }
  if (avecAudio && a.description_audio_path) liste.push(a.description_audio_path);
  // Un fichier hors du dossier du déclarant n'appartient pas à cet avis : on n'y touche pas.
  // (Les avis de démonstration partagent un seul dossier de photos.)
  const dossier = a.avis_prive?.declarant_id;
  if (!a.fictif && liste.some((c) => c.split("/")[0] !== dossier)) throw new Error("Fichier hors du dossier du déclarant");
  return liste;
}

/** Déplace des fichiers d'un stockage à l'autre. Un fichier déjà déplacé n'est pas une erreur. */
async function deplacer(chemins: string[], de: string, vers: string) {
  for (const chemin of chemins) {
    const { error } = await sb.storage.from(de).move(chemin, chemin, { destinationBucket: vers });
    if (!error) continue;
    const { data } = await sb.storage.from(vers).list(chemin.split("/").slice(0, -1).join("/"), {
      search: chemin.split("/").pop(),
    });
    if (!data?.some((f) => f.name === chemin.split("/").pop())) throw new Error(`${chemin} : ${error.message}`);
  }
}

Deno.serve(async (req) => {
  const secret = Deno.env.get("TACHES_FICHIERS_SECRET");
  if (!secret || req.headers.get("x-tache-secret") !== secret) return new Response("Non autorisé", { status: 401 });

  const { data: taches, error } = await sb
    .from("taches_fichiers")
    .select("id, tache, tentatives, avis:avis(id, photo_path, photo_reduites, description_audio_path, fictif, avis_prive(declarant_id))")
    .is("fait_le", null)
    .is("annule_le", null)
    .lte("a_faire_le", new Date().toISOString())
    .lt("tentatives", MAX_TENTATIVES)
    .order("a_faire_le")
    .limit(PAR_PASSAGE);
  if (error) return new Response(error.message, { status: 500 });

  const bilan = { faites: 0, erreurs: 0 };
  for (const t of taches ?? []) {
    const avis = t.avis as unknown as Avis | null;
    try {
      if (!avis) throw new Error("Avis introuvable");
      if (t.tache === "archiver") {
        await deplacer(fichiers(avis, true), "avis", "archives");
        await sb.from("avis").update({ photo_archivee: true }).eq("id", avis.id);
      } else if (t.tache === "restaurer") {
        await deplacer(fichiers(avis, true), "archives", "avis");
        await sb.from("avis").update({ photo_archivee: false }).eq("id", avis.id);
      } else if (t.tache === "retirer_photo_retrouve") {
        await deplacer(fichiers(avis, false), "avis", "archives");
        await sb.from("avis").update({ photo_archivee: true }).eq("id", avis.id);
      }
      await sb.from("taches_fichiers").update({ fait_le: new Date().toISOString(), erreur: null }).eq("id", t.id);
      bilan.faites++;
    } catch (e) {
      await sb
        .from("taches_fichiers")
        .update({ tentatives: t.tentatives + 1, erreur: (e as Error).message.slice(0, 500) })
        .eq("id", t.id);
      bilan.erreurs++;
    }
  }
  // Fichiers envoyés pour une publication qui n'a jamais abouti.
  const { data: orphelins } = await sb.rpc("fichiers_avis_orphelins", { p_limite: 100 });
  const noms = (orphelins ?? []) as string[];
  const { error: purge } = noms.length ? await sb.storage.from("avis").remove(noms) : { error: null };
  return Response.json({ ...bilan, orphelins: purge ? `erreur : ${purge.message}` : noms.length });
});
