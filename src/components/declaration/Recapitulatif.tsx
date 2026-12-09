"use client";

import type { ReactNode } from "react";
import { Check } from "lucide-react";
import type { Dictionary } from "@/i18n/get-dictionary";
import type { Commune } from "@/lib/communes";
import { instantDisparition, type Brouillon } from "@/lib/declaration";
import { dateLongue, heure as heureLisible } from "@/lib/format";
import { Ecran, remplir, useAdresseFichier } from "./ui";

type T = Dictionary["declaration"];
/** Écran à rouvrir pour corriger une réponse. */
export type CleRecap = "nom" | "age" | "sexe" | "photo" | "commune" | "date" | "description" | "lien";

// Chargé à la demande (avant-dernier écran) pour alléger le premier chargement du formulaire.
export default function Recapitulatif({
  t,
  personne,
  brouillon: b,
  commune,
  photo,
  audio,
  onRetour,
  onModifier,
  onValide,
}: {
  t: T;
  personne: Dictionary["personne"];
  brouillon: Brouillon;
  commune?: Commune;
  photo: Blob | null;
  audio: Blob | null;
  onRetour: () => void;
  onModifier: (e: CleRecap) => void;
  onValide: () => void;
}) {
  const apercu = useAdresseFichier(photo);
  const sonAudio = useAdresseFichier(audio);
  const quand =
    b.date && b.heure ? `${dateLongue(instantDisparition(b.date, b.heure), "fr")}, ${heureLisible(instantDisparition(b.date, b.heure), "fr")}` : "";
  const lignes: { cle: CleRecap; titre: string; contenu: ReactNode }[] = [
    { cle: "nom", titre: t.recap.nom, contenu: b.nom },
    { cle: "age", titre: t.recap.age, contenu: b.age == null ? personne.ageInconnu : remplir(personne.age, { age: b.age }) },
    { cle: "sexe", titre: t.recap.sexe, contenu: b.sexe ? t.sexe[b.sexe] : "" },
    {
      cle: "photo",
      titre: t.recap.photo,
      contenu: apercu ? (
        // eslint-disable-next-line @next/next/no-img-element -- photo locale, pas encore envoyée
        <img src={apercu} alt={t.recap.avecPhoto} className="aspect-[4/5] w-28 border-2 border-encre object-cover" />
      ) : (
        t.recap.sansPhoto
      ),
    },
    {
      cle: "commune",
      titre: t.recap.lieu,
      contenu: (
        <>
          <strong className="block">{b.lieu}</strong>
          {commune ? `${commune.nom}, ${commune.departementNom}` : ""}
        </>
      ),
    },
    { cle: "date", titre: t.recap.quand, contenu: quand },
    {
      cle: "description",
      titre: t.recap.description,
      contenu: (
        <>
          {b.description && <span className="block whitespace-pre-line">{b.description}</span>}
          {sonAudio && (
            <span className="mt-2 flex flex-col gap-1">
              <span className="font-bold">{t.recap.messageVocal}</span>
              <audio controls src={sonAudio} className="w-full" />
            </span>
          )}
        </>
      ),
    },
    { cle: "lien", titre: t.recap.lien, contenu: b.lien ? t.lien[b.lien] : "" },
  ];

  return (
    <Ecran question={t.recap.titre} aide={t.recap.texte} libelleRetour={t.retour} onRetour={onRetour} onSuivant={onValide} libelleSuivant={t.recap.toutEstBon} iconeSuivant={Check}>
      <dl className="flex flex-col border-2 border-encre bg-surface">
        {lignes.map((l) => (
          <div key={l.cle} className="flex flex-col gap-1 border-b border-trait p-3 last:border-b-0">
            <div className="flex items-center justify-between gap-3">
              <dt className="font-bold text-encre-douce">{l.titre}</dt>
              <button type="button" onClick={() => onModifier(l.cle)} className="min-h-tap px-2 font-bold text-rouge-fonce underline underline-offset-4">
                {t.modifier}
              </button>
            </div>
            <dd className="text-lg">{l.contenu}</dd>
          </div>
        ))}
      </dl>
    </Ecran>
  );
}

