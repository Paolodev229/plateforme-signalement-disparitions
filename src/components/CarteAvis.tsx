import Link from "next/link";
import { Check } from "lucide-react";
import type { Dictionary } from "@/i18n/get-dictionary";
import type { Locale } from "@/i18n/config";
import type { AvisAffiche } from "@/lib/avis";
import { dateCourte, genre } from "@/lib/format";
import { PhotoAvis } from "./PhotoAvis";
import { TempsRelatif } from "./TempsRelatif";

export type Carte = Pick<
  AvisAffiche,
  "code" | "nom_affiche" | "age" | "sexe" | "photo_path" | "photo_reduites" | "commune_nom" | "disparu_le" | "statut" | "confiance" | "retrouve_le"
>;

/** Un avis dans la liste de l'accueil : photo d'abord, toute la carte est cliquable. */
export function CarteAvis({
  avis,
  t,
  lang,
  prioritaire = false,
}: {
  avis: Carte;
  t: Dictionary;
  lang: Locale;
  /** Première photo visible de la page : chargée tout de suite. */
  prioritaire?: boolean;
}) {
  const g = genre(avis.sexe);
  const retrouve = avis.statut === "retrouve";
  const nom = avis.nom_affiche!;
  const nomAge = avis.age == null ? nom : `${nom}, ${t.personne.age.replace("{age}", String(avis.age)).replace(" ", "\u00a0")}`;

  return (
    <li>
      <Link
        href={`/a/${avis.code}`}
        prefetch={false}
        className="flex h-full flex-col gap-2 rounded-lg bg-surface p-2 text-encre no-underline outline-offset-2 hover:outline-2 hover:outline-trait"
      >
        <div className="relative">
          <PhotoAvis
            chemin={avis.photo_path}
            reduites={avis.photo_reduites}
            nom={nom}
            libelleSansPhoto={t.fiche.pasDePhoto}
            mention={retrouve ? undefined : t.fiche.photoAAjouter}
            taille="carte"
            prioritaire={prioritaire}
          />
          <span
            className={`absolute top-2 left-2 rounded-full px-2 py-0.5 text-xs font-bold ${
              retrouve ? "bg-vert text-surface" : "bg-jaune text-encre"
            }`}
          >
            {retrouve ? (
              t.statut.retrouve[g]
            ) : (
              <TempsRelatif
                iso={avis.disparu_le!}
                modele={t.duree.depuis}
                unites={t.duree}
                texteServeur={dateCourte(avis.disparu_le!, lang).replace(/ \d{4}$/, "")}
              />
            )}
          </span>
        </div>
        <div className="flex flex-col gap-0.5 px-1 pb-1">
          <p className="font-bold leading-tight">{nomAge}</p>
          <p className="text-sm text-gris">{avis.commune_nom}</p>
          {avis.confiance === "verifie_police" && (
            <p className="flex items-center gap-1 text-sm font-bold">
              <Check aria-hidden="true" className="size-3.5 shrink-0 rounded-full bg-encre p-0.5 text-jaune" strokeWidth={3.5} />
              {t.confiance.verifie_police}
            </p>
          )}
        </div>
      </Link>
    </li>
  );
}
