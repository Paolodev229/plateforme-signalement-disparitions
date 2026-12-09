"use client";

import { useId, useState } from "react";
import { MapPin } from "lucide-react";
import type { Dictionary } from "@/i18n/get-dictionary";
import type { Commune } from "@/lib/communes";
import { champTexte } from "./ui";

const normaliser = (s: string) =>
  s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** Recherche dans les 77 communes : on tape le début du nom, puis on touche la bonne. */
export function ChoixCommune({
  t,
  communes,
  choisie,
  onChoix,
  idChamp,
}: {
  t: Dictionary["declaration"]["commune"];
  communes: Commune[];
  choisie?: number;
  onChoix: (id: number) => void;
  idChamp: string;
}) {
  const [saisie, setSaisie] = useState("");
  const idListe = useId();
  const terme = normaliser(saisie);
  const resultats = terme
    ? communes
        .filter((c) => {
          const nom = normaliser(c.nom);
          return nom.startsWith(terme) || nom.split(" ").some((mot) => mot.startsWith(terme)) || normaliser(c.departementNom).startsWith(terme);
        })
        .slice(0, 8)
    : [];
  const actuelle = communes.find((c) => c.id === choisie);

  return (
    <div className="flex flex-col gap-3">
      {actuelle && !terme && (
        <p className="flex items-center gap-2 text-lg font-bold">
          <MapPin aria-hidden="true" className="size-6 shrink-0" />
          {t.choisie.replace("{commune}", `${actuelle.nom} (${actuelle.departementNom})`)}
        </p>
      )}
      <input
        id={idChamp}
        type="search"
        autoComplete="off"
        enterKeyHint="search"
        placeholder={t.chercher}
        value={saisie}
        onChange={(e) => setSaisie(e.target.value)}
        aria-controls={idListe}
        className={champTexte}
        autoFocus={!actuelle}
      />
      <ul id={idListe} className="flex flex-col gap-2" aria-live="polite">
        {resultats.map((c) => (
          <li key={c.id}>
            <button
              type="button"
              onClick={() => onChoix(c.id)}
              aria-pressed={c.id === choisie}
              className="flex min-h-tap w-full flex-col items-start rounded-md border-2 border-encre bg-blanc px-4 py-2 text-left hover:bg-papier aria-pressed:border-alerte aria-pressed:bg-alerte-pale"
            >
              <span className="text-lg font-bold">{c.nom}</span>
              <span className="text-encre-douce">{c.departementNom}</span>
            </button>
          </li>
        ))}
      </ul>
      {terme && resultats.length === 0 && <p className="font-bold">{t.aucune}</p>}
    </div>
  );
}
