/**
 * Déclaration d'une disparition : données du brouillon et règles de validation.
 * Partagé entre le formulaire (navigateur) et le serveur (étape 6) : mêmes règles
 * que les contraintes de la base (table « avis » et fonction publier_avis).
 */

export const LIENS = ["parent", "enfant", "conjoint", "frere_soeur", "autre_famille", "ami", "voisin", "autre"] as const;
export type Lien = (typeof LIENS)[number];
export type Sexe = "feminin" | "masculin";

export type Brouillon = {
  nom: string;
  /** Âge en années, ou null si le déclarant ne le connaît pas. undefined : pas encore répondu. */
  age?: number | null;
  sexe?: Sexe;
  /** La photo elle-même est gardée à part (IndexedDB) ; ici, seulement si on a répondu. */
  photo?: "oui" | "non";
  communeId?: number;
  lieu: string;
  /** Date de la disparition, AAAA-MM-JJ (heure du Bénin). */
  date?: string;
  /** Heure approximative, HH:MM. */
  heure?: string;
  description: string;
  audio?: boolean;
  lien?: Lien;
  telephone: string;
  /** Adresse de connexion (quand l'identité est un e-mail). */
  email?: string;
  /** Identifiant du brouillon : dossier des fichiers envoyés (rejouable sans doublon). */
  id?: string;
};

export const BROUILLON_VIDE: Brouillon = { nom: "", lieu: "", description: "", telephone: "" };

export const LIMITES = {
  nomMin: 2,
  nomMax: 80,
  ageMax: 120,
  lieuMin: 2,
  lieuMax: 200,
  descriptionMax: 2000,
  /** Durée maximale d'un message vocal, en secondes. */
  audioMaxSecondes: 120,
  /** Ancienneté maximale d'une disparition déclarée, en jours. */
  joursMax: 3650,
} as const;

/** Clés d'erreur (traduites dans fr.json > declaration.erreurs). */
export type Erreur =
  | "nomCourt"
  | "nomLong"
  | "ageInvalide"
  | "communeManquante"
  | "lieuCourt"
  | "lieuLong"
  | "dateManquante"
  | "dateFuture"
  | "dateAncienne"
  | "heureManquante"
  | "heureFuture"
  | "descriptionManquante"
  | "descriptionLongue"
  | "telephoneInvalide"
  | "emailInvalide";

const longueur = (s: string) => s.trim().length;

export function verifierNom(nom: string): Erreur | null {
  if (longueur(nom) < LIMITES.nomMin) return "nomCourt";
  if (longueur(nom) > LIMITES.nomMax) return "nomLong";
  return null;
}

export function verifierAge(texte: string): { age: number } | { erreur: Erreur } {
  const t = texte.trim();
  if (!/^\d{1,3}$/.test(t)) return { erreur: "ageInvalide" };
  const age = Number(t);
  return age <= LIMITES.ageMax ? { age } : { erreur: "ageInvalide" };
}

export function verifierLieu(lieu: string): Erreur | null {
  if (longueur(lieu) < LIMITES.lieuMin) return "lieuCourt";
  if (longueur(lieu) > LIMITES.lieuMax) return "lieuLong";
  return null;
}

export function verifierDescription(description: string, audio: boolean): Erreur | null {
  if (longueur(description) > LIMITES.descriptionMax) return "descriptionLongue";
  if (!audio && longueur(description) === 0) return "descriptionManquante";
  return null;
}

// --- Dates, à l'heure du Bénin (UTC+1, sans heure d'été) ------------------------

const DECALAGE_BENIN_MS = 60 * 60 * 1000;

/** Date du jour au Bénin, décalée de `jours` (0 = aujourd'hui, -1 = hier), AAAA-MM-JJ. */
export function jourBenin(jours = 0, maintenant = Date.now()): string {
  return new Date(maintenant + DECALAGE_BENIN_MS + jours * 86_400_000).toISOString().slice(0, 10);
}

/** Instant de la disparition (ISO, UTC) à partir de la date et de l'heure saisies au Bénin. */
export function instantDisparition(date: string, heure: string): string {
  return new Date(`${date}T${heure}:00+01:00`).toISOString();
}

export function verifierDate(date: string | undefined, maintenant = Date.now()): Erreur | null {
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return "dateManquante";
  if (date > jourBenin(0, maintenant)) return "dateFuture";
  if (date < jourBenin(-LIMITES.joursMax, maintenant)) return "dateAncienne";
  return null;
}

export function verifierHeure(date: string, heure: string | undefined, maintenant = Date.now()): Erreur | null {
  if (!heure || !/^([01]\d|2[0-3]):[0-5]\d$/.test(heure)) return "heureManquante";
  // Une heure à venir aujourd'hui n'est pas possible (marge d'une heure, comme dans la base).
  if (Date.parse(instantDisparition(date, heure)) > maintenant + 60 * 60 * 1000) return "heureFuture";
  return null;
}

// --- Téléphone -----------------------------------------------------------------

/**
 * Numéro béninois au format international (+229 01 XX XX XX XX), ou null.
 * Accepte les 10 chiffres actuels (01…), l'ancien format à 8 chiffres
 * (complété par 01, règle de l'ARCEP depuis novembre 2024) et l'indicatif 229.
 */
export function normaliserTelephone(saisie: string): string | null {
  let chiffres = saisie.replace(/[\s.\-()]/g, "");
  if (chiffres.startsWith("+")) chiffres = chiffres.slice(1);
  else if (chiffres.startsWith("00")) chiffres = chiffres.slice(2);
  if (!/^\d+$/.test(chiffres)) return null;
  if (chiffres.length > 10 && chiffres.startsWith("229")) chiffres = chiffres.slice(3);
  if (chiffres.length === 8) chiffres = `01${chiffres}`;
  if (!/^01\d{8}$/.test(chiffres)) return null;
  return `+229${chiffres}`;
}

/** +2290197123456 → « 01 97 12 34 56 » (pour l'affichage). */
export function telephoneLisible(international: string): string {
  return international.replace(/^\+229/, "").replace(/(\d{2})(?=\d)/g, "$1 ");
}
