/**
 * Adresse du bouton « Partager sur WhatsApp » : passe par /partage, qui compte le
 * partage et écrit lui-même le message à partir de l'avis (personne ne peut faire
 * préremplir un autre texte par un lien de la plateforme).
 */
export function lienWhatsapp(source: "accueil" | "fiche" | "confirmation" | "mes-avis", code: string) {
  return `/partage?${new URLSearchParams({ source, code })}`;
}
