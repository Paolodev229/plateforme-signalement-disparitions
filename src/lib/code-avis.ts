/** Référence saisie à la main : « bj 418 » → « BJ-0418 ». null si ce n'est pas une référence. */
export function normaliserCode(brut: string): string | null {
  let texte = brut;
  try {
    texte = decodeURIComponent(brut);
  } catch {
    return null;
  }
  const m = /^bj[-\s]?(\d{1,8})$/i.exec(texte.trim());
  return m ? `BJ-${m[1].padStart(4, "0")}` : null;
}
