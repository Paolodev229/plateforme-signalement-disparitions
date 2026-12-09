import { preconnect, preload } from "react-dom";
import { urlMedia } from "@/lib/avis";

type Taille = "bandeau" | "carte" | "alerte";

const CADRES: Record<Taille, string> = {
  bandeau: "h-[340px] w-full", // haut de la fiche
  carte: "h-32 w-full rounded-[16px]", // carte de la liste
  alerte: "h-[108px] w-[92px] shrink-0 rounded-md", // carte d'alerte de l'accueil
};

/**
 * Photo d'un avis, ou une silhouette sur fond pêche quand il n'y en a pas.
 * Balise <img> simple : les photos sont déjà compressées dans le navigateur
 * avant l'envoi, inutile de payer une optimisation d'image côté serveur.
 */
export function PhotoAvis({
  chemin,
  nom,
  libelleSansPhoto,
  taille,
}: {
  chemin: string | null;
  nom: string;
  libelleSansPhoto: string;
  taille: Taille;
}) {
  const cadre = CADRES[taille];

  if (!chemin) {
    return (
      <div role="img" aria-label={libelleSansPhoto} className={`${cadre} flex items-end justify-center overflow-hidden bg-peche`}>
        <svg
          viewBox="0 0 80 92"
          aria-hidden="true"
          className={taille === "bandeau" ? "h-[260px]" : taille === "carte" ? "h-[104px]" : "h-[92px]"}
        >
          <circle cx="40" cy="34" r="18" className="fill-peche-fonce" />
          <path d="M6 92c2-20 16-32 34-32s32 12 34 32z" className="fill-peche-fonce" />
        </svg>
      </div>
    );
  }

  const url = urlMedia(chemin);
  const prioritaire = taille !== "carte";
  // En 3G, ouvrir la connexion au stockage coûte plusieurs allers-retours : on l'annonce
  // dans l'en-tête de la page pour qu'elle s'ouvre pendant le téléchargement du HTML.
  preconnect(new URL(url).origin);
  if (prioritaire) preload(url, { as: "image", fetchPriority: "high" });

  return (
    // eslint-disable-next-line @next/next/no-img-element -- voir le commentaire ci-dessus
    <img
      src={url}
      alt={nom}
      className={`${cadre} bg-peche object-cover`}
      loading={prioritaire ? "eager" : "lazy"}
      decoding="async"
      fetchPriority={prioritaire ? "high" : "auto"}
    />
  );
}
