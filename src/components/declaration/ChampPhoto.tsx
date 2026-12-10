"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { Camera, Check, LoaderCircle, RotateCcw, Trash2, TriangleAlert } from "lucide-react";
import type { Dictionary } from "@/i18n/get-dictionary";
import { Bouton, MessageErreur, poidsLisible, remplir, useAdresseFichier } from "./ui";

type Textes = Dictionary["declaration"]["photo"];

/**
 * Prendre ou choisir une photo : un seul bouton, le téléphone propose l'appareil photo
 * ou la galerie. Elle est réduite et compressée dans le téléphone (module chargé
 * seulement à ce moment-là), puis gardée jusqu'à la publication.
 * Si elle semble floue ou trop sombre, on propose d'en reprendre une, sans bloquer.
 */
export function ChampPhoto({ t, photo, onPhoto }: { t: Textes; photo: Blob | null; onPhoto: (photo: Blob | null) => void }) {
  const champ = useRef<HTMLInputElement>(null);
  const [etat, setEtat] = useState<"repos" | "preparation" | "illisible">("repos");
  const [defaut, setDefaut] = useState<"sombre" | "floue" | null>(null);
  const apercu = useAdresseFichier(photo);

  async function choisir(e: ChangeEvent<HTMLInputElement>) {
    const fichier = e.target.files?.[0];
    e.target.value = ""; // pouvoir rechoisir la même photo
    if (!fichier) return;
    setEtat("preparation");
    setDefaut(null);
    try {
      const { compresserPhoto, analyserPhoto } = await import("@/lib/client/photo");
      const compressee = await compresserPhoto(fichier);
      onPhoto(compressee);
      setEtat("repos");
      setDefaut(await analyserPhoto(compressee));
    } catch {
      setEtat("illisible");
    }
  }

  const ouvrir = () => champ.current?.click();

  return (
    <div className="flex flex-col gap-3">
      {/* Sans « capture » : Android et iPhone proposent l'appareil photo ou la galerie. */}
      <input ref={champ} type="file" accept="image/*" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={choisir} />

      {etat === "preparation" && (
        <p role="status" className="flex items-center gap-3 text-lg font-bold">
          <LoaderCircle aria-hidden="true" className="size-6 animate-spin" />
          {t.preparation}
        </p>
      )}
      {etat === "illisible" && <MessageErreur id="erreur-photo">{t.illisible}</MessageErreur>}

      {photo && apercu && etat !== "preparation" && (
        <figure className="flex flex-col gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element -- photo locale, pas encore envoyée */}
          <img src={apercu} alt={t.apercu} className="aspect-[4/5] w-full max-w-60 rounded-lg object-cover" />
          <figcaption className="text-sm text-gris">{remplir(t.poids, { poids: poidsLisible(photo.size) })}</figcaption>
        </figure>
      )}

      {photo && defaut && etat === "repos" ? (
        <div role="status" className="flex flex-col gap-3 rounded-md border-2 border-jaune bg-surface p-4">
          <p className="flex gap-2 font-bold">
            <TriangleAlert aria-hidden="true" className="mt-0.5 size-5 shrink-0" strokeWidth={2.4} />
            {t.defaut[defaut]}
          </p>
          <Bouton icone={RotateCcw} onClick={ouvrir}>
            {t.reprendre}
          </Bouton>
          <Bouton icone={Check} variante="secondaire" onClick={() => setDefaut(null)}>
            {t.garder}
          </Bouton>
        </div>
      ) : (
        <Bouton icone={Camera} variante={photo ? "secondaire" : "principal"} onClick={ouvrir} disabled={etat === "preparation"}>
          {photo ? t.changer : t.prendre}
        </Bouton>
      )}
      {photo && (
        <Bouton icone={Trash2} variante="discret" onClick={() => (setDefaut(null), onPhoto(null))}>
          {t.retirer}
        </Bouton>
      )}
    </div>
  );
}
