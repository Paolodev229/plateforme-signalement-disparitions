import Link from "next/link";
import { BadgeCheck } from "lucide-react";
import type { Dictionary } from "@/i18n/get-dictionary";
import type { Locale } from "@/i18n/config";
import type { AvisAffiche } from "@/lib/avis";
import { agePersonne, dateCourte, genre } from "@/lib/format";
import { PhotoAvis } from "./PhotoAvis";

type Carte = Pick<
  AvisAffiche,
  "code" | "nom_affiche" | "age" | "sexe" | "photo_path" | "commune_nom" | "disparu_le" | "statut" | "confiance" | "retrouve_le"
>;

/** Un avis dans la liste de l'accueil : toute la carte est cliquable. */
export function CarteAvis({ avis, t, lang }: { avis: Carte; t: Dictionary; lang: Locale }) {
  const g = genre(avis.sexe);
  const retrouve = avis.statut === "retrouve";
  const date = retrouve
    ? t.carte.retrouveLe[g].replace("{date}", dateCourte(avis.retrouve_le!, lang))
    : t.carte.disparuLe[g].replace("{date}", dateCourte(avis.disparu_le!, lang));

  return (
    <li>
      <Link
        href={`/a/${avis.code}`}
        prefetch={false}
        className={`flex gap-3 border-2 bg-blanc p-2 no-underline hover:bg-papier ${retrouve ? "border-retrouve" : "border-encre"}`}
      >
        <PhotoAvis chemin={avis.photo_path} nom={avis.nom_affiche!} libelleSansPhoto={t.fiche.pasDePhoto} taille="vignette" />
        <div className="flex min-w-0 flex-col gap-1">
          <p className="font-titre text-xl font-bold leading-tight">{avis.nom_affiche}</p>
          <p>
            {agePersonne(t, avis.age, avis.sexe)} · {avis.commune_nom}
          </p>
          <p className={retrouve ? "font-bold text-retrouve" : "text-encre-douce"}>{date}</p>
          {avis.confiance === "verifie_police" && (
            <p className="flex items-center gap-1 font-bold text-police">
              <BadgeCheck aria-hidden="true" className="size-5 shrink-0" />
              {t.confiance.verifie_police}
            </p>
          )}
        </div>
      </Link>
    </li>
  );
}
