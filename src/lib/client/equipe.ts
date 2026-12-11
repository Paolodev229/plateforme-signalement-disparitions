// Espaces internes (modération, commissariat), depuis le navigateur.
// Chargé à la demande : la bibliothèque Supabase ne pèse que sur ces écrans.
// Les droits sont vérifiés par la base (RLS et fonctions RPC), pas par l'écran.
import { horsLigne, supabase, type ErreurEnvoi, type Resultat } from "./publication";
import type { Database } from "@/lib/supabase/types";

type Enums = Database["public"]["Enums"];
export type Role = Enums["role_utilisateur"];
export type Decision = Exclude<Enums["statut_signalement"], "nouveau">;

function erreurBase(e: { code?: string }): ErreurEnvoi {
  if (e.code === "42501") return "compteBloque";
  if (e.code === "P0002") return "fichierManquant";
  return "inconnue";
}

async function attraper<T>(f: () => Promise<Resultat<T>>): Promise<Resultat<T>> {
  try {
    return await f();
  } catch (e) {
    return { ok: false, erreur: horsLigne(e) ? "reseau" : "inconnue", detail: (e as Error).message };
  }
}

/** Rôle et commissariat de la personne connectée (null si pas de session). */
export async function monProfil(): Promise<{
  role: Role;
  banni: boolean;
  commissariatId: string | null;
  commissariat: string | null;
} | null> {
  const sb = supabase();
  const { data: s } = await sb.auth.getSession();
  if (!s.session) return null;
  const { data } = await sb
    .from("profiles")
    .select("role, banni, commissariat_id, commissariat:commissariats(nom)")
    .eq("id", s.session.user.id)
    .maybeSingle();
  if (!data) return null;
  return {
    role: data.role,
    banni: data.banni,
    commissariatId: data.commissariat_id,
    commissariat: data.commissariat?.nom ?? null,
  };
}

const COLONNES_AVIS =
  "id, code, nom_affiche, age, sexe, statut, confiance, fictif, photo_path, photo_reduites, photo_archivee, description, description_audio_path, lieu_texte, disparu_le, created_at, commune:communes(nom)";

type LigneAvis = {
  id: string;
  code: string;
  nom_affiche: string;
  age: number | null;
  sexe: Enums["sexe"] | null;
  statut: Enums["statut_avis"];
  confiance: Enums["niveau_confiance"];
  fictif: boolean;
  photo_path: string | null;
  photo_reduites: boolean;
  photo_archivee: boolean;
  description: string | null;
  description_audio_path: string | null;
  lieu_texte: string;
  disparu_le: string;
  created_at: string;
  commune: { nom: string } | null;
};

export type AvisInterne = Omit<LigneAvis, "commune" | "photo_path" | "description_audio_path"> & {
  commune: string;
  /** Adresse de la photo : publique, ou signée (1 heure) si elle est aux archives. */
  photo: string | null;
  audio: string | null;
};

/** Adresses des fichiers : stockage public, ou archives (lisibles par l'équipe seulement). */
async function avecFichiers(lignes: LigneAvis[]): Promise<AvisInterne[]> {
  const sb = supabase();
  const archives = lignes.flatMap((a) =>
    a.photo_archivee ? [a.photo_path, a.description_audio_path].filter((c): c is string => !!c) : [],
  );
  const signees = new Map<string, string>();
  if (archives.length) {
    const { data } = await sb.storage.from("archives").createSignedUrls(archives, 3600);
    for (const s of data ?? []) if (s.path && s.signedUrl) signees.set(s.path, s.signedUrl);
  }
  const publique = (c: string) => sb.storage.from("avis").getPublicUrl(c).data.publicUrl;
  return lignes.map(({ commune, photo_path, description_audio_path, ...a }) => {
    const adresse = (c: string | null) => (!c ? null : a.photo_archivee ? (signees.get(c) ?? null) : publique(c));
    return {
      ...a,
      commune: commune?.nom ?? "",
      photo: adresse(
        photo_path && a.photo_reduites && !a.photo_archivee ? photo_path.replace(/\.[a-z0-9]+$/i, "-480.webp") : photo_path,
      ),
      audio: adresse(description_audio_path),
    };
  });
}

// --- Modération --------------------------------------------------------------------

export type Signalement = {
  id: string;
  motif: Enums["motif_signalement"];
  commentaire: string | null;
  recuLe: string;
};
export type DossierModeration = { avis: AvisInterne; signalements: Signalement[] };

/** Signalements en attente, regroupés par avis (les avis les plus signalés d'abord). */
export function fileSignalements(): Promise<Resultat<DossierModeration[]>> {
  return attraper<DossierModeration[]>(async () => {
    const { data, error } = await supabase()
      .from("signalements")
      .select(`id, motif, commentaire, created_at, avis:avis!inner(${COLONNES_AVIS})`)
      .eq("statut", "nouveau")
      .is("information_id", null)
      .order("created_at");
    if (error) return { ok: false, erreur: erreurBase(error), detail: error.message };
    const parAvis = new Map<string, { avis: LigneAvis; signalements: Signalement[] }>();
    for (const s of data ?? []) {
      const avis = s.avis as unknown as LigneAvis;
      const d = parAvis.get(avis.id) ?? { avis, signalements: [] };
      d.signalements.push({ id: s.id, motif: s.motif, commentaire: s.commentaire, recuLe: s.created_at });
      parAvis.set(avis.id, d);
    }
    const dossiers = [...parAvis.values()].sort(
      (a, b) =>
        b.signalements.length - a.signalements.length ||
        a.signalements[0].recuLe.localeCompare(b.signalements[0].recuLe),
    );
    const avis = await avecFichiers(dossiers.map((d) => d.avis));
    return { ok: true, valeur: dossiers.map((d, i) => ({ avis: avis[i], signalements: d.signalements })) };
  });
}

export type MessageSignale = {
  id: string;
  motif: Enums["motif_signalement"];
  commentaire: string | null;
  recuLe: string;
  avisCode: string;
  avisNom: string;
  texte: string | null;
  lieu: string | null;
  audio: boolean;
  envoyeLe: string;
};

/** Messages de témoins signalés par une famille (arnaque, menace), les plus anciens d'abord. */
export function messagesSignales(): Promise<Resultat<MessageSignale[]>> {
  return attraper<MessageSignale[]>(async () => {
    const { data, error } = await supabase()
      .from("signalements")
      .select(
        "id, motif, commentaire, created_at, avis:avis!inner(code, nom_affiche), information:informations!inner(texte, lieu_texte, audio_path, created_at)",
      )
      .eq("statut", "nouveau")
      .not("information_id", "is", null)
      .order("created_at");
    if (error) return { ok: false, erreur: erreurBase(error), detail: error.message };
    return {
      ok: true,
      valeur: (data ?? []).map((s) => {
        const avis = s.avis as unknown as { code: string; nom_affiche: string };
        const info = s.information as unknown as { texte: string | null; lieu_texte: string | null; audio_path: string | null; created_at: string };
        return {
          id: s.id,
          motif: s.motif,
          commentaire: s.commentaire,
          recuLe: s.created_at,
          avisCode: avis.code,
          avisNom: avis.nom_affiche,
          texte: info.texte,
          lieu: info.lieu_texte,
          audio: !!info.audio_path,
          envoyeLe: info.created_at,
        };
      }),
    };
  });
}

/** Décision sur un message signalé : classer ou transmettre à l'INF, et bloquer son auteur si besoin. */
export function traiterMessage(
  signalementId: string,
  decision: "garde_en_ligne" | "transmis_inf",
  bannir: boolean,
  motif: string,
): Promise<Resultat> {
  return attraper(async () => {
    const { error } = await supabase().rpc("traiter_signalement_information", {
      p_signalement: signalementId,
      p_decision: decision,
      p_bannir_auteur: bannir,
      p_motif: motif.trim() || undefined,
    });
    return error ? { ok: false, erreur: erreurBase(error), detail: error.message } : { ok: true };
  });
}

/** Avis retirés (les 50 derniers), pour une remise en ligne éventuelle. */
export function avisRetires(): Promise<Resultat<AvisInterne[]>> {
  return attraper<AvisInterne[]>(async () => {
    const { data, error } = await supabase()
      .from("avis")
      .select(COLONNES_AVIS)
      .eq("statut", "retire")
      .order("updated_at", { ascending: false })
      .limit(50);
    if (error) return { ok: false, erreur: erreurBase(error), detail: error.message };
    return { ok: true, valeur: await avecFichiers((data ?? []) as unknown as LigneAvis[]) };
  });
}

/** Décision pour tous les signalements en attente d'un avis. */
export function traiterAvis(avisId: string, decision: Decision, bannir: boolean, motif: string): Promise<Resultat> {
  return attraper(async () => {
    const { error } = await supabase().rpc("traiter_signalements_avis", {
      p_avis: avisId,
      p_decision: decision,
      p_bannir_declarant: bannir,
      p_motif: motif.trim() || undefined,
    });
    return error ? { ok: false, erreur: erreurBase(error), detail: error.message } : { ok: true };
  });
}

export function remettreEnLigne(avisId: string): Promise<Resultat> {
  return attraper(async () => {
    const { error } = await supabase().rpc("remettre_en_ligne", { p_avis: avisId });
    return error ? { ok: false, erreur: erreurBase(error), detail: error.message } : { ok: true };
  });
}

// --- Commissariat ------------------------------------------------------------------

/**
 * Avis qui demandent une vérification à mon commissariat. Le filtre est nécessaire :
 * les avis en recherche sont lisibles par tous. La base refuse de toute façon de
 * valider un avis adressé à un autre commissariat.
 */
export function demandesVerification(commissariatId: string): Promise<Resultat<AvisInterne[]>> {
  return attraper<AvisInterne[]>(async () => {
    const { data, error } = await supabase()
      .from("avis")
      .select(COLONNES_AVIS)
      .eq("confiance", "verification_demandee")
      .eq("commissariat_id", commissariatId)
      .order("updated_at");
    if (error) return { ok: false, erreur: erreurBase(error), detail: error.message };
    return { ok: true, valeur: await avecFichiers((data ?? []) as unknown as LigneAvis[]) };
  });
}

export function valider(avisId: string, controles: Record<string, boolean>): Promise<Resultat> {
  return attraper(async () => {
    const { error } = await supabase().rpc("valider_verification", { p_avis: avisId, p_controles: controles });
    return error ? { ok: false, erreur: erreurBase(error), detail: error.message } : { ok: true };
  });
}

export function refuser(avisId: string, motif: string): Promise<Resultat> {
  return attraper(async () => {
    const { error } = await supabase().rpc("refuser_verification", { p_avis: avisId, p_motif: motif.trim() });
    return error ? { ok: false, erreur: erreurBase(error), detail: error.message } : { ok: true };
  });
}

// --- Commun ------------------------------------------------------------------------

/** Numéro du déclarant (commissariat sollicité ou équipe). Chaque consultation est journalisée. */
export function telephoneDeclarant(avisId: string): Promise<Resultat<string>> {
  return attraper<string>(async () => {
    const { data, error } = await supabase().rpc("telephone_declarant", { p_avis: avisId });
    if (error || !data) return { ok: false, erreur: erreurBase(error ?? {}), detail: error?.message };
    return { ok: true, valeur: data.startsWith("+") ? data : `+${data}` };
  });
}

export { numeroConnecte, deconnecter } from "./compte";
