import type { Locale } from "@/i18n/config";
import { format, type Dictionary } from "@/i18n/get-dictionary";
import { urlAvis, type AvisAffiche } from "@/lib/avis";
import { dateCourte, genre } from "@/lib/format";

/** Message WhatsApp d'un avis : recherche (nom, âge, date, commune, lien) ou retrouvé. */
export function texteDePartage(avis: AvisAffiche, t: Dictionary, lang: Locale) {
  const g = genre(avis.sexe);
  const nom = avis.nom_affiche!;
  const url = urlAvis(avis.code!);
  if (avis.statut === "retrouve") return format(t.partage.retrouve[g], { nom, url });
  return format(t.partage.recherche[g], {
    nom,
    age: avis.age == null ? t.personne.ageInconnu : format(t.personne.age, { age: avis.age }),
    date: dateCourte(avis.disparu_le!, lang),
    commune: avis.commune_nom!,
    url,
  });
}
