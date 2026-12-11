// Témoins, signalements et « Mes avis », depuis le navigateur.
// Chargé à la demande (import dynamique), comme la publication : la bibliothèque
// Supabase ne pèse que sur ces écrans.
import { EXTENSIONS, horsLigne, supabase, type ErreurEnvoi, type Resultat } from "./publication";
import type { Database } from "@/lib/supabase/types";

type MotifSignalement = Database["public"]["Enums"]["motif_signalement"];

/** Erreur de la base (code PostgreSQL) → message simple. */
function erreurBase(e: { code?: string; message?: string }): ErreurEnvoi {
  if (e.code === "53400") return "limiteJour";
  if (e.code === "42501") return "compteBloque";
  if (e.code === "23505") return "dejaSignale";
  if (e.code === "P0002") return "fichierManquant";
  return "inconnue";
}

async function attraper<T>(f: () => Promise<Resultat<T>>): Promise<Resultat<T>> {
  try {
    return await f();
  } catch (e) {
    return { ok: false, erreur: horsLigne(e) || (e as { envoi?: boolean }).envoi ? "reseau" : "inconnue", detail: (e as Error).message };
  }
}

async function utilisateur() {
  const { data } = await supabase().auth.getSession();
  return data.session?.user ?? null;
}

/** Numéro (ou adresse e-mail) confirmé sur ce téléphone (session en cours), ou null. */
export async function numeroConnecte(): Promise<string | null> {
  const u = await utilisateur();
  return u?.phone ? `+${u.phone.replace(/^\+/, "")}` : (u?.email ?? null);
}

export async function deconnecter() {
  await supabase().auth.signOut({ scope: "local" });
}

// --- Témoin ----------------------------------------------------------------------

export function envoyerInformation(i: {
  avisId: string;
  texte: string;
  lieu: string;
  rappel: boolean;
  /** Numéro de rappel, quand l'identité est un e-mail. */
  telephoneRappel?: string | null;
  audio: Blob | null;
}): Promise<Resultat> {
  return attraper(async () => {
    const sb = supabase();
    const u = await utilisateur();
    if (!u) return { ok: false, erreur: "codeInvalide" };
    let cheminAudio: string | null = null;
    if (i.audio) {
      const type = i.audio.type.split(";")[0] || "audio/webm";
      cheminAudio = `${u.id}/${i.avisId}/${crypto.randomUUID()}.${EXTENSIONS[type] ?? "webm"}`;
      const { error } = await sb.storage.from("informations").upload(cheminAudio, i.audio, { contentType: type });
      if (error) throw Object.assign(new Error(error.message), { envoi: true });
    }
    const { error } = await sb.from("informations").insert({
      avis_id: i.avisId,
      texte: i.texte.trim() || null,
      lieu_texte: i.lieu.trim() || null,
      audio_path: cheminAudio,
      rappel_accepte: i.rappel,
      telephone_rappel: (i.rappel && i.telephoneRappel) || null,
      anonyme: !i.rappel,
    });
    return error ? { ok: false, erreur: erreurBase(error), detail: error.message } : { ok: true };
  });
}

// --- Signalement -----------------------------------------------------------------

export function signalerAvis(avisId: string, motif: MotifSignalement, commentaire: string): Promise<Resultat> {
  return attraper(async () => {
    const { error } = await supabase()
      .from("signalements")
      .insert({ avis_id: avisId, motif, commentaire: commentaire.trim() || null });
    return error ? { ok: false, erreur: erreurBase(error), detail: error.message } : { ok: true };
  });
}

// --- Mes avis --------------------------------------------------------------------

export type MonAvis = {
  id: string;
  code: string;
  nom: string;
  age: number | null;
  sexe: Database["public"]["Enums"]["sexe"] | null;
  statut: Database["public"]["Enums"]["statut_avis"];
  confiance: Database["public"]["Enums"]["niveau_confiance"];
  photo: string | null;
  photoReduites: boolean;
  commune: string;
  disparuLe: string;
  nonLues: number;
  total: number;
};

export function mesAvis(): Promise<Resultat<MonAvis[]>> {
  return attraper<MonAvis[]>(async () => {
    const u = await utilisateur();
    if (!u) return { ok: false, erreur: "codeInvalide" };
    const { data, error } = await supabase()
      .from("avis_prive")
      .select(
        "avis:avis!inner(id, code, nom_affiche, age, sexe, statut, confiance, photo_path, photo_reduites, photo_archivee, disparu_le, created_at, commune:communes(nom), informations(id, lue_le))",
      )
      .eq("declarant_id", u.id);
    if (error) return { ok: false, erreur: erreurBase(error), detail: error.message };
    const liste = data
      .map(({ avis: a }) => ({
        id: a.id,
        code: a.code,
        nom: a.nom_affiche,
        age: a.age,
        sexe: a.sexe,
        statut: a.statut,
        confiance: a.confiance,
        photo: a.photo_archivee ? null : a.photo_path,
        photoReduites: a.photo_reduites,
        commune: a.commune?.nom ?? "",
        disparuLe: a.disparu_le,
        nonLues: a.informations.filter((i) => !i.lue_le).length,
        total: a.informations.length,
        creeLe: a.created_at,
      }))
      .sort((x, y) => y.creeLe.localeCompare(x.creeLe))
      .map(({ creeLe, ...a }) => (void creeLe, a));
    return { ok: true, valeur: liste };
  });
}

export type InformationRecue = {
  id: string;
  texte: string | null;
  lieu: string | null;
  audio: string | null; // adresse temporaire (1 heure) du message vocal
  rappel: boolean;
  recueLe: string;
  lueLe: string | null;
};

/** Informations reçues pour un avis, les plus récentes d'abord ; marquées lues. */
export function informationsRecues(avisId: string): Promise<Resultat<InformationRecue[]>> {
  return attraper<InformationRecue[]>(async () => {
    const sb = supabase();
    const { data, error } = await sb
      .from("informations")
      .select("id, texte, lieu_texte, audio_path, rappel_accepte, created_at, lue_le")
      .eq("avis_id", avisId)
      .order("created_at", { ascending: false });
    if (error) return { ok: false, erreur: erreurBase(error), detail: error.message };

    const chemins = data.map((i) => i.audio_path).filter((c): c is string => !!c);
    const adresses = new Map<string, string>();
    if (chemins.length) {
      const { data: signees } = await sb.storage.from("informations").createSignedUrls(chemins, 3600);
      for (const s of signees ?? []) if (s.path && s.signedUrl) adresses.set(s.path, s.signedUrl);
    }
    const nonLues = data.filter((i) => !i.lue_le).map((i) => i.id);
    if (nonLues.length) await sb.from("informations").update({ lue_le: new Date().toISOString() }).in("id", nonLues);

    return {
      ok: true,
      valeur: data.map((i) => ({
        id: i.id,
        texte: i.texte,
        lieu: i.lieu_texte,
        audio: i.audio_path ? (adresses.get(i.audio_path) ?? null) : null,
        rappel: i.rappel_accepte,
        recueLe: i.created_at,
        lueLe: i.lue_le,
      })),
    };
  });
}

/** Numéro d'un témoin qui a accepté d'être rappelé (consultation inscrite au journal). */
export function telephoneTemoin(informationId: string): Promise<Resultat<string>> {
  return attraper<string>(async () => {
    const { data, error } = await supabase().rpc("telephone_temoin", { p_information: informationId });
    return error || !data ? { ok: false, erreur: erreurBase(error ?? {}), detail: error?.message } : { ok: true, valeur: data };
  });
}

/** La famille signale un message reçu (demande d'argent, menace…) à la modération. */
export function signalerInformation(informationId: string, motif: MotifSignalement): Promise<Resultat> {
  return attraper(async () => {
    const { error } = await supabase().rpc("signaler_information", { p_information: informationId, p_motif: motif });
    return error ? { ok: false, erreur: erreurBase(error), detail: error.message } : { ok: true };
  });
}

export function marquerRetrouve(avisId: string): Promise<Resultat> {
  return attraper(async () => {
    const { error } = await supabase().rpc("marquer_retrouve", { p_avis: avisId });
    return error ? { ok: false, erreur: erreurBase(error), detail: error.message } : { ok: true };
  });
}

export type Commissariat = { id: string; nom: string; commune: string };

export function commissariats(): Promise<Resultat<Commissariat[]>> {
  return attraper<Commissariat[]>(async () => {
    const { data, error } = await supabase().from("commissariats").select("id, nom, commune:communes(nom)").order("nom");
    if (error) return { ok: false, erreur: erreurBase(error), detail: error.message };
    return { ok: true, valeur: data.map((c) => ({ id: c.id, nom: c.nom, commune: c.commune?.nom ?? "" })) };
  });
}

export function demanderVerification(avisId: string, commissariatId: string): Promise<Resultat> {
  return attraper(async () => {
    const { error } = await supabase().rpc("demander_verification", { p_avis: avisId, p_commissariat: commissariatId });
    return error ? { ok: false, erreur: erreurBase(error), detail: error.message } : { ok: true };
  });
}

/** Ajoute la photo d'un avis publié sans photo (JPEG et, si possible, versions WebP). */
export function ajouterPhoto(avisId: string, photo: Blob): Promise<Resultat> {
  return attraper(async () => {
    const sb = supabase();
    const u = await utilisateur();
    if (!u) return { ok: false, erreur: "codeInvalide" };
    const dossier = `${u.id}/${avisId}`;
    const envoyer = async (blob: Blob, nom: string, type: string) => {
      const { error } = await sb.storage
        .from("avis")
        .upload(`${dossier}/${nom}`, blob, { contentType: type, upsert: true, cacheControl: "31536000" });
      if (error) throw Object.assign(new Error(error.message), { envoi: true });
    };
    const reduites = await (await import("./photo")).versionsReduites(photo);
    await Promise.all([
      envoyer(photo, "photo.jpg", "image/jpeg"),
      reduites && envoyer(reduites.v480, "photo-480.webp", "image/webp"),
      reduites && envoyer(reduites.v240, "photo-240.webp", "image/webp"),
    ]);
    const { error } = await sb.rpc("ajouter_photo", { p_avis: avisId, p_photo_path: `${dossier}/photo.jpg` });
    return error ? { ok: false, erreur: erreurBase(error), detail: error.message } : { ok: true };
  });
}
