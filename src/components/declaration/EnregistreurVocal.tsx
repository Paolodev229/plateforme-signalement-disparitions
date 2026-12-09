"use client";

import { useEffect, useRef, useState } from "react";
import { Mic, RotateCcw, Square, Trash2 } from "lucide-react";
import type { Dictionary } from "@/i18n/get-dictionary";
import type { Enregistrement, ErreurMicro } from "@/lib/client/audio";
import { LIMITES } from "@/lib/declaration";
import { Bouton, MessageErreur, remplir, useAdresseFichier } from "./ui";

type Textes = Dictionary["declaration"]["description"];

const duree = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/** Message vocal : enregistrer, réécouter, recommencer ou supprimer. */
export function EnregistreurVocal({
  t,
  audio,
  onAudio,
  onEnCours,
}: {
  t: Textes;
  audio: Blob | null;
  onAudio: (audio: Blob | null) => void;
  /** Prévenu au début et à la fin d'un enregistrement (pour masquer « Continuer »). */
  onEnCours?: (enCours: boolean) => void;
}) {
  const [etat, setEtat] = useState<"repos" | "demande" | "enregistrement">("repos");
  const [erreur, setErreur] = useState<ErreurMicro | null>(null);
  const [secondes, setSecondes] = useState(0);
  const enregistrement = useRef<Enregistrement | null>(null);
  const adresse = useAdresseFichier(audio);

  // Compteur, et arrêt automatique à la durée maximale.
  useEffect(() => {
    if (etat !== "enregistrement") return;
    const debut = Date.now();
    const minuterie = setInterval(() => {
      const ecoule = Math.floor((Date.now() - debut) / 1000);
      setSecondes(ecoule);
      if (ecoule >= LIMITES.audioMaxSecondes) void arreter();
    }, 250);
    return () => clearInterval(minuterie);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- arreter ne dépend que de refs
  }, [etat]);

  // Quitter l'écran pendant l'enregistrement coupe le micro.
  useEffect(() => () => enregistrement.current?.annuler(), []);

  async function demarrer() {
    setErreur(null);
    setSecondes(0);
    setEtat("demande");
    try {
      const { demarrerEnregistrement } = await import("@/lib/client/audio");
      enregistrement.current = await demarrerEnregistrement();
      setEtat("enregistrement");
      onEnCours?.(true);
    } catch (e) {
      setErreur(e === "refuse" ? "refuse" : "indisponible");
      setEtat("repos");
    }
  }

  async function arreter() {
    const en = enregistrement.current;
    if (!en) return;
    enregistrement.current = null;
    const blob = await en.arreter();
    setEtat("repos");
    onEnCours?.(false);
    onAudio(blob.size > 0 ? blob : null);
  }

  if (etat === "enregistrement") {
    return (
      <div className="flex flex-col gap-3 border-2 border-alerte bg-alerte-pale p-4">
        <p role="status" className="flex items-center gap-3 text-lg font-bold text-alerte-fonce">
          <span aria-hidden="true" className="size-3 animate-pulse rounded-full bg-alerte" />
          {remplir(t.enCours, { duree: `${duree(secondes)} / ${duree(LIMITES.audioMaxSecondes)}` })}
        </p>
        <Bouton icone={Square} onClick={arreter}>
          {t.arreter}
        </Bouton>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {erreur && <MessageErreur id="erreur-micro">{erreur === "refuse" ? t.microRefuse : t.microIndisponible}</MessageErreur>}

      {audio && adresse ? (
        <>
          <p className="font-bold">{t.ecouter}</p>
          <audio controls src={adresse} className="w-full" />
          <Bouton icone={RotateCcw} variante="secondaire" onClick={demarrer}>
            {t.refaire}
          </Bouton>
          <Bouton icone={Trash2} variante="discret" onClick={() => onAudio(null)}>
            {t.supprimer}
          </Bouton>
        </>
      ) : (
        <>
          <Bouton icone={Mic} variante="secondaire" onClick={demarrer} disabled={etat === "demande"}>
            {t.vocal}
          </Bouton>
          <p className="text-encre-douce">{t.vocalAide}</p>
        </>
      )}
    </div>
  );
}
