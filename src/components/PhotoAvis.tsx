import { preconnect, preload } from "react-dom";
import { urlMedia } from "@/lib/avis";

type Taille = "bandeau" | "carte" | "alerte" | "vignette";

const CADRES: Record<Taille, string> = {
  bandeau: "h-[340px] w-full", // haut de la fiche
  carte: "h-32 w-full rounded-[16px]", // carte de la liste
  alerte: "h-[108px] w-[92px] shrink-0 rounded-md", // carte d'alerte de l'accueil
  vignette: "size-11 shrink-0 rounded-sm", // encart « dernier retrouvé »
};

/** Hauteur de la silhouette dans chaque cadre. */
const SILHOUETTES: Record<Taille, string> = { bandeau: "h-[260px]", carte: "h-[104px]", alerte: "h-[92px]", vignette: "h-10" };

/**
 * Adresse de la photo à la bonne taille : 480 px pour la fiche, 240 px ailleurs.
 * Les versions WebP réduites existent quand « reduites » est vrai ; sinon, la photo d'origine.
 */
export function adressePhoto(chemin: string, reduites: boolean | null | undefined, taille: Taille) {
  if (!reduites) return urlMedia(chemin);
  return urlMedia(chemin.replace(/\.[a-z0-9]+$/i, taille === "bandeau" ? "-480.webp" : "-240.webp"));
}

/**
 * Photo d'un avis, ou une silhouette sur fond pêche quand il n'y en a pas.
 * Balise <img> simple : les photos sont déjà compressées dans le navigateur
 * avant l'envoi, inutile de payer une optimisation d'image côté serveur.
 * Seule la première photo visible est prioritaire ; les autres se chargent en différé.
 */
export function PhotoAvis({
  chemin,
  reduites,
  nom,
  libelleSansPhoto,
  mention,
  taille,
  prioritaire = taille === "bandeau" || taille === "alerte",
}: {
  chemin: string | null;
  reduites?: boolean | null;
  nom: string;
  libelleSansPhoto: string;
  /** Texte visible sur la silhouette (« Photo à ajouter »). */
  mention?: string;
  taille: Taille;
  prioritaire?: boolean;
}) {
  const cadre = CADRES[taille];

  if (!chemin) {
    return (
      <div
        role="img"
        aria-label={mention ?? libelleSansPhoto}
        className={`${cadre} relative flex items-end justify-center overflow-hidden bg-peche`}
      >
        <svg viewBox="0 0 80 92" aria-hidden="true" className={SILHOUETTES[taille]}>
          <circle cx="40" cy="34" r="18" className="fill-peche-fonce" />
          <path d="M6 92c2-20 16-32 34-32s32 12 34 32z" className="fill-peche-fonce" />
        </svg>
        {mention && (
          <span
            aria-hidden="true"
            className={`absolute rounded-full bg-surface px-2.5 py-0.5 font-bold text-encre ${
              taille === "bandeau" ? "top-20 text-sm" : "bottom-2 text-xs"
            }`}
          >
            {mention}
          </span>
        )}
      </div>
    );
  }

  const url = adressePhoto(chemin, reduites, taille);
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
