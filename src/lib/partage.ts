/** Adresse du bouton « Partager sur WhatsApp » : passe par /partage pour compter le partage. */
export function lienWhatsapp(
  texte: string,
  source: "accueil" | "fiche" | "confirmation" | "mes-avis",
  code?: string,
) {
  const p = new URLSearchParams({ texte, source });
  if (code) p.set("code", code);
  return `/partage?${p}`;
}
