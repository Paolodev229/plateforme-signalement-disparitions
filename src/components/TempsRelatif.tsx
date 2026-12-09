"use client";

import { useSyncExternalStore } from "react";

/**
 * « il y a 2 h », « depuis 3 j » : calculé dans le navigateur, à l'heure du téléphone.
 * Les pages sont mises en cache côté serveur : on y affiche la date (texteServeur),
 * remplacée par la durée dès que la page est active, puis mise à jour chaque minute.
 */
const abonner = (prevenir: () => void) => {
  const minuterie = setInterval(prevenir, 60_000);
  return () => clearInterval(minuterie);
};
const minuteCourante = () => Math.floor(Date.now() / 60_000);

export type TextesDuree = { minutes: string; heures: string; jours: string };

export function TempsRelatif({
  iso,
  modele,
  unites,
  texteServeur,
}: {
  iso: string;
  /** Phrase avec {duree}, ex. « il y a {duree} », « Recherchée depuis {duree} ». */
  modele: string;
  /** « {n} min », « {n} h », « {n} j ». */
  unites: TextesDuree;
  texteServeur: string;
}) {
  const minute = useSyncExternalStore(abonner, minuteCourante, () => null);
  if (minute === null) return <>{texteServeur}</>;

  const minutes = Math.max(1, minute - Math.floor(Date.parse(iso) / 60_000));
  const duree =
    minutes < 60
      ? unites.minutes.replace("{n}", String(minutes))
      : minutes < 48 * 60
        ? unites.heures.replace("{n}", String(Math.floor(minutes / 60)))
        : unites.jours.replace("{n}", String(Math.floor(minutes / 1440)));
  return <>{modele.replace("{duree}", duree)}</>;
}
