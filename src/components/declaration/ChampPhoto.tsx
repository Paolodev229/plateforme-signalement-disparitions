"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { Camera, ImagePlus, LoaderCircle, Trash2 } from "lucide-react";
import type { Dictionary } from "@/i18n/get-dictionary";
import { Bouton, MessageErreur, poidsLisible, remplir, useAdresseFichier } from "./ui";

type Textes = Dictionary["declaration"]["photo"];

/**
 * Prendre ou choisir une photo. Elle est réduite et compressée dans le téléphone
 * (module chargé seulement à ce moment-là), puis gardée jusqu'à la publication.
 */
export function ChampPhoto({ t, photo, onPhoto }: { t: Textes; photo: Blob | null; onPhoto: (photo: Blob | null) => void }) {
  const camera = useRef<HTMLInputElement>(null);
  const galerie = useRef<HTMLInputElement>(null);
  const [etat, setEtat] = useState<"repos" | "preparation" | "illisible">("repos");
  const apercu = useAdresseFichier(photo);

  async function choisir(e: ChangeEvent<HTMLInputElement>) {
    const fichier = e.target.files?.[0];
    e.target.value = ""; // pouvoir rechoisir la même photo
    if (!fichier) return;
    setEtat("preparation");
    try {
      const { compresserPhoto } = await import("@/lib/client/photo");
      onPhoto(await compresserPhoto(fichier));
      setEtat("repos");
    } catch {
      setEtat("illisible");
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {/* capture : ouvre directement l'appareil photo sur Android et iPhone */}
      <input ref={camera} type="file" accept="image/*" capture="environment" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={choisir} />
      <input ref={galerie} type="file" accept="image/*" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={choisir} />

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
          <img src={apercu} alt={t.apercu} className="aspect-[4/5] w-full max-w-60 border-2 border-encre object-cover" />
          <figcaption className="text-encre-douce">{remplir(t.poids, { poids: poidsLisible(photo.size) })}</figcaption>
        </figure>
      )}

      <Bouton icone={Camera} variante={photo ? "secondaire" : "principal"} onClick={() => camera.current?.click()} disabled={etat === "preparation"}>
        {photo ? t.changer : t.prendre}
      </Bouton>
      {!photo && (
        <Bouton icone={ImagePlus} variante="secondaire" onClick={() => galerie.current?.click()} disabled={etat === "preparation"}>
          {t.choisir}
        </Bouton>
      )}
      {photo && (
        <Bouton icone={Trash2} variante="discret" onClick={() => onPhoto(null)}>
          {t.retirer}
        </Bouton>
      )}
    </div>
  );
}
