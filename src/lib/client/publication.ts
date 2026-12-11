// Connexion par code (SMS ou e-mail) et publication d'un avis, depuis le navigateur.
// Chargé à la demande (import dynamique) : la bibliothèque Supabase ne pèse
// que sur le formulaire, au moment où l'on demande le code.
import { createClient } from "@/lib/supabase/browser";
import { instantDisparition, type Brouillon } from "@/lib/declaration";
import type { Commune } from "@/lib/communes";

export type ErreurEnvoi =
  | "smsIndisponible"
  | "smsTropTot"
  | "codeInvalide"
  | "limiteJour"
  | "compteBloque"
  | "fichierManquant"
  | "dejaSignale"
  | "emailRefuse"
  | "reseau"
  | "inconnue";

export type Resultat<T = void> =
  | ({ ok: true } & (T extends void ? unknown : { valeur: T }))
  | { ok: false; erreur: ErreurEnvoi; detail?: string };

let client: ReturnType<typeof createClient> | null = null;
export const supabase = () => (client ??= createClient());

/** Supabase garde le numéro sans « + » : « 2290197123456 ». */
const memeNumero = (a?: string | null, b?: string | null) => !!a && !!b && a.replace(/^\+/, "") === b.replace(/^\+/, "");

export const horsLigne = (e: unknown) =>
  (typeof navigator !== "undefined" && !navigator.onLine) ||
  (e instanceof TypeError && /fetch|network|load/i.test(e.message));

function erreurAuth(e: { status?: number; code?: string; message?: string }): ErreurEnvoi {
  if (e.status === 429 || e.code?.startsWith("over_")) return "smsTropTot";
  if (e.code === "otp_expired" || e.code === "invalid_credentials" || e.status === 403) return "codeInvalide";
  if (e.status === 503 || e.code === "phone_provider_disabled" || e.code === "sms_send_failed") return "smsIndisponible";
  if (e.code === "user_banned") return "compteBloque";
  if (e.code === "email_address_invalid" || /jetable/i.test(e.message ?? "")) return "emailRefuse";
  if (e.status === 0 || e.message?.includes("fetch")) return "reseau";
  return "inconnue";
}

/** Déjà connecté avec ce numéro (ou cette adresse) sur ce téléphone ? Alors pas besoin d'un nouveau code. */
export async function dejaConnecte(identifiant: string) {
  const { data } = await supabase().auth.getSession();
  const u = data.session?.user;
  return identifiant.includes("@")
    ? !!u?.email && u.email.toLowerCase() === identifiant
    : memeNumero(u?.phone, identifiant);
}

/** Code par SMS, ou par e-mail si l'identifiant est une adresse. */
export async function envoyerCode(identifiant: string): Promise<Resultat> {
  try {
    const { jetonCaptcha } = await import("./captcha");
    const captchaToken = await jetonCaptcha();
    const { error } = identifiant.includes("@")
      ? await supabase().auth.signInWithOtp({
          email: identifiant,
          options: { shouldCreateUser: true, captchaToken },
        })
      : await supabase().auth.signInWithOtp({
          phone: identifiant,
          options: { channel: "sms", captchaToken },
        });
    return error
      ? { ok: false, erreur: erreurAuth(error), detail: error.message }
      : { ok: true };
  } catch (e) {
    return { ok: false, erreur: horsLigne(e) ? "reseau" : "inconnue" };
  }
}

export async function verifierCode(
  identifiant: string,
  code: string,
): Promise<Resultat> {
  try {
    const { error } = identifiant.includes("@")
      ? await supabase().auth.verifyOtp({
          email: identifiant,
          token: code,
          type: "email",
        })
      : await supabase().auth.verifyOtp({
          phone: identifiant,
          token: code,
          type: "sms",
        });
    return error
      ? { ok: false, erreur: erreurAuth(error), detail: error.message }
      : { ok: true };
  } catch (e) {
    return { ok: false, erreur: horsLigne(e) ? "reseau" : "inconnue" };
  }
}

export const EXTENSIONS: Record<string, string> = {
  "audio/webm": "webm",
  "audio/ogg": "ogg",
  "audio/mp4": "m4a",
  "audio/mpeg": "mp3",
  "audio/aac": "aac",
};

/**
 * Envoie la photo et le message vocal, puis publie l'avis.
 * Rejouable sans doublon de fichiers : les chemins dépendent de l'identifiant du brouillon.
 */
export async function publier(
  b: Brouillon & { id: string },
  commune: Commune,
  photo: Blob | null,
  audio: Blob | null,
): Promise<Resultat<string>> {
  const sb = supabase();
  try {
    const { data: session } = await sb.auth.getSession();
    const uid = session.session?.user.id;
    if (!uid) return { ok: false, erreur: "codeInvalide" };

    const envoyer = async (blob: Blob, nom: string, type: string) => {
      const chemin = `${uid}/${b.id}/${nom}`;
      const { error } = await sb.storage.from("avis").upload(chemin, blob, { contentType: type, upsert: true, cacheControl: "31536000" });
      if (error) throw Object.assign(new Error(error.message), { envoi: true });
      return chemin;
    };
    const typeAudio = audio?.type.split(";")[0] || "audio/webm";
    // Versions réduites pour la fiche et les cartes (quelques dizaines de Ko en 3G).
    // La base note leur présence (avis.photo_reduites) ; sans elles, le JPEG est affiché.
    const reduites = photo ? await (await import("./photo")).versionsReduites(photo) : null;
    const [cheminPhoto, cheminAudio] = await Promise.all([
      photo ? envoyer(photo, "photo.jpg", "image/jpeg") : null,
      audio ? envoyer(audio, `message.${EXTENSIONS[typeAudio] ?? "webm"}`, typeAudio) : null,
      reduites && envoyer(reduites.v480, "photo-480.webp", "image/webp"),
      reduites && envoyer(reduites.v240, "photo-240.webp", "image/webp"),
    ]);

    const { data, error } = await sb.rpc("publier_avis", {
      p_nom_affiche: b.nom,
      p_age: b.age as number, // null accepté par la base : « âge non connu »
      p_sexe: b.sexe!,
      p_lieu_texte: b.lieu,
      p_departement: commune.departement,
      p_commune_id: commune.id,
      p_disparu_le: instantDisparition(b.date!, b.heure!),
      p_lien: b.lien!,
      p_description: b.description || undefined,
      p_description_audio_path: cheminAudio ?? undefined,
      p_photo_path: cheminPhoto ?? undefined,
      // Contact pour la police et la modération (obligatoire si l'identité est un e-mail).
      p_telephone_contact: b.telephone || undefined,
    });
    if (error) {
      const erreur: ErreurEnvoi =
        error.code === "53400" ? "limiteJour"
        : error.code === "42501" ? "compteBloque"
        : error.code === "P0002" ? "fichierManquant"
        : "inconnue";
      return { ok: false, erreur, detail: error.message };
    }
    return { ok: true, valeur: data.code };
  } catch (e) {
    if (horsLigne(e) || (e as { envoi?: boolean }).envoi) return { ok: false, erreur: "reseau", detail: (e as Error).message };
    return { ok: false, erreur: "inconnue", detail: (e as Error).message };
  }
}
