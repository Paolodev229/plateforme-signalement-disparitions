import { preconnect, preload } from "react-dom";
import { UserRound } from "lucide-react";
import { urlMedia } from "@/lib/avis";

/**
 * Photo d'un avis, ou un cadre « Pas de photo ».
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
  taille: "vignette" | "grande";
}) {
  const cadre = taille === "grande" ? "aspect-[4/5] w-full max-w-sm" : "h-24 w-20 shrink-0";

  if (!chemin) {
    // Sans photo, un cadre compact : le nom doit rester visible sans faire défiler.
    const cadreVide = taille === "grande" ? "h-36 w-full max-w-sm" : cadre;
    return (
      <div className={`${cadreVide} flex flex-col items-center justify-center gap-1 border-2 border-trait bg-papier text-encre-douce`}>
        <UserRound aria-hidden="true" className={taille === "grande" ? "size-14" : "size-10"} strokeWidth={1.5} />
        {taille === "grande" && <span className="font-bold">{libelleSansPhoto}</span>}
      </div>
    );
  }

  const url = urlMedia(chemin);
  // En 3G, ouvrir la connexion au stockage coûte plusieurs allers-retours : on l'annonce
  // dans l'en-tête de la page pour qu'elle s'ouvre pendant le téléchargement du HTML.
  preconnect(new URL(url).origin);
  if (taille === "grande") preload(url, { as: "image", fetchPriority: "high" });

  return (
    // eslint-disable-next-line @next/next/no-img-element -- voir le commentaire ci-dessus
    <img
      src={url}
      alt={nom}
      className={`${cadre} border-2 border-encre bg-papier object-cover`}
      loading={taille === "grande" ? "eager" : "lazy"}
      decoding="async"
      fetchPriority={taille === "grande" ? "high" : "auto"}
    />
  );
}
