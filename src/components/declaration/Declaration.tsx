"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { CalendarDays, Check, CircleCheck, House, MessageSquare, Phone, Play, RotateCcw, Send } from "lucide-react";
import type { Dictionary } from "@/i18n/get-dictionary";
import type { Commune } from "@/lib/communes";
import {
  BROUILLON_VIDE,
  LIENS,
  LIMITES,
  instantDisparition,
  jourBenin,
  normaliserTelephone,
  telephoneLisible,
  verifierAge,
  verifierDate,
  verifierDescription,
  verifierHeure,
  verifierLieu,
  verifierNom,
  type Brouillon,
  type Erreur,
} from "@/lib/declaration";
import { dateCourte, dateLongue, heure as heureLisible } from "@/lib/format";
import { ChampPhoto } from "./ChampPhoto";
import { ChoixCommune } from "./ChoixCommune";
import { EnregistreurVocal } from "./EnregistreurVocal";
import { Bouton, Ecran, champTexte, remplir, useAdresseFichier } from "./ui";

type T = Dictionary["declaration"];

const ORDRE = [
  "debut",
  "nom",
  "age",
  "sexe",
  "photo",
  "commune",
  "lieu",
  "date",
  "heure",
  "description",
  "lien",
  "recap",
  "telephone",
  "code",
  "fin",
] as const;
type Etape = (typeof ORDRE)[number];
/** Écrans numérotés « Question n sur N ». */
const NUMEROTEES = ORDRE.filter((e) => !["debut", "recap", "fin"].includes(e));

// Étape 5 : pas encore de SMS. Le vrai envoi arrive à l'étape 6.
const CODE_DE_TEST = "123456";

export function Declaration({
  t,
  personne,
  partage,
  communes,
  numeroPolice,
  site,
}: {
  t: T;
  personne: Dictionary["personne"];
  partage: Dictionary["partage"]["recherche"];
  communes: Commune[];
  numeroPolice: string;
  site: string;
}) {
  const [etape, setEtape] = useState<Etape>("debut");
  const [brouillon, setBrouillon] = useState<Brouillon>(BROUILLON_VIDE);
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [audio, setAudio] = useState<Blob | null>(null);
  const [reprise, setReprise] = useState<Etape | null>(null);
  /** Modification lancée depuis le récapitulatif : « Continuer » y ramène. */
  const [depuisRecap, setDepuisRecap] = useState(false);
  const pret = useRef(false);

  // --- Brouillon gardé dans le téléphone -------------------------------------
  useEffect(() => {
    let actif = true;
    void (async () => {
      const { lireBrouillon, lireFichier, effacerBrouillon } = await import("@/lib/client/brouillon");
      const sauvegarde = lireBrouillon();
      if (sauvegarde?.etape === "fin") await effacerBrouillon();
      const [p, a] = await Promise.all([lireFichier("photo"), lireFichier("audio")]);
      if (!actif) return;
      if (sauvegarde && sauvegarde.etape !== "debut" && sauvegarde.etape !== "fin") {
        setBrouillon(sauvegarde.brouillon);
        setReprise(ORDRE.includes(sauvegarde.etape as Etape) ? (sauvegarde.etape as Etape) : "nom");
        setPhoto(p);
        setAudio(a);
      }
      pret.current = true;
    })();
    return () => {
      actif = false;
    };
  }, []);

  useEffect(() => {
    if (!pret.current || etape === "debut") return;
    // Arrivé au bout : le brouillon (photo et message vocal compris) est effacé du téléphone.
    void import("@/lib/client/brouillon").then(({ ecrireBrouillon, effacerBrouillon }) =>
      etape === "fin" ? effacerBrouillon() : ecrireBrouillon({ brouillon, etape }),
    );
  }, [brouillon, etape]);

  const changer = useCallback((modif: Partial<Brouillon>) => setBrouillon((b) => ({ ...b, ...modif })), []);

  const changerPhoto = (p: Blob | null) => {
    setPhoto(p);
    changer({ photo: p ? "oui" : undefined });
    void import("@/lib/client/brouillon").then(({ ecrireFichier }) => ecrireFichier("photo", p));
  };
  const changerAudio = (a: Blob | null) => {
    setAudio(a);
    changer({ audio: !!a });
    void import("@/lib/client/brouillon").then(({ ecrireFichier }) => ecrireFichier("audio", a));
  };

  // --- Navigation : le bouton « Retour » du téléphone revient à la question précédente.
  useEffect(() => {
    history.replaceState({ ...history.state, etape: "debut" }, "");
    const surRetour = (e: PopStateEvent) => {
      const cible = e.state?.etape as Etape | undefined;
      setEtape(cible && ORDRE.includes(cible) ? cible : "debut");
    };
    window.addEventListener("popstate", surRetour);
    return () => window.removeEventListener("popstate", surRetour);
  }, []);

  const aller = (cible: Etape) => {
    history.pushState({ ...history.state, etape: cible }, "");
    setEtape(cible);
  };
  const suivant = () => {
    if (depuisRecap && etape !== "recap") {
      setDepuisRecap(false);
      return aller("recap");
    }
    aller(ORDRE[ORDRE.indexOf(etape) + 1]);
  };
  const precedent = () => history.back();
  const modifier = (cible: Etape) => {
    setDepuisRecap(true);
    aller(cible);
  };

  async function recommencer() {
    const { effacerBrouillon } = await import("@/lib/client/brouillon");
    await effacerBrouillon();
    setBrouillon(BROUILLON_VIDE);
    setPhoto(null);
    setAudio(null);
    setReprise(null);
    setDepuisRecap(false);
  }

  const numero = NUMEROTEES.indexOf(etape as (typeof NUMEROTEES)[number]);
  const commun = {
    progression: numero >= 0 ? remplir(t.progression, { n: numero + 1, total: NUMEROTEES.length }) : undefined,
    libelleRetour: t.retour,
    onRetour: precedent,
    libelleSuivant: t.continuer,
  };
  const erreurTexte = (e: Erreur | null) => (e ? t.erreurs[e] : null);
  const commune = communes.find((c) => c.id === brouillon.communeId);

  switch (etape) {
    case "debut":
      return (
        <Ecran question={t.debut.titre} focusTitre={false}>
          <p className="text-lg">{t.debut.texte}</p>
          <p className="text-lg">{t.debut.preparez}</p>
          <p className="flex gap-3 border-l-4 border-alerte bg-alerte-pale px-3 py-2 text-lg">
            <Phone aria-hidden="true" className="mt-1 size-5 shrink-0" />
            <span>
              {t.debut.urgence.split("{numero}")[0]}
              <a href={`tel:${numeroPolice}`} className="font-bold">
                {numeroPolice}
              </a>
              {t.debut.urgence.split("{numero}")[1]}
            </span>
          </p>
          {reprise ? (
            <>
              <p className="font-bold">{t.debut.brouillon}</p>
              <Bouton icone={Play} onClick={() => aller(reprise)}>
                {t.debut.reprendre}
              </Bouton>
              <Bouton icone={RotateCcw} variante="secondaire" onClick={recommencer}>
                {t.debut.recommencer}
              </Bouton>
            </>
          ) : (
            <Bouton icone={Play} onClick={() => aller("nom")}>
              {t.debut.commencer}
            </Bouton>
          )}
        </Ecran>
      );

    case "nom":
      return <EcranNom key="nom" t={t} commun={commun} valeur={brouillon.nom} onValide={(nom) => (changer({ nom }), suivant())} erreurTexte={erreurTexte} />;

    case "age":
      return (
        <EcranAge
          key="age"
          t={t}
          commun={commun}
          valeur={brouillon.age}
          onValide={(age) => (changer({ age }), suivant())}
          erreurTexte={erreurTexte}
        />
      );

    case "sexe":
      return (
        <Ecran question={t.sexe.question} {...commun}>
          <div className="flex flex-col gap-3">
            {(["feminin", "masculin"] as const).map((s) => (
              <Bouton key={s} variante="choix" aria-pressed={brouillon.sexe === s} onClick={() => (changer({ sexe: s }), suivant())}>
                {t.sexe[s]}
              </Bouton>
            ))}
          </div>
        </Ecran>
      );

    case "photo":
      return (
        <Ecran question={t.photo.question} aide={t.photo.aide} {...commun} onSuivant={photo ? suivant : undefined}>
          <ChampPhoto t={t.photo} photo={photo} onPhoto={changerPhoto} />
          {!photo && (
            <Bouton variante="discret" onClick={() => (changer({ photo: "non" }), suivant())}>
              {t.photo.sansPhoto}
            </Bouton>
          )}
        </Ecran>
      );

    case "commune":
      return (
        <EcranCommune
          key="commune"
          t={t}
          commun={commun}
          communes={communes}
          valeur={brouillon.communeId}
          onChoix={(communeId) => (changer({ communeId }), suivant())}
          erreurTexte={erreurTexte}
        />
      );

    case "lieu":
      return <EcranLieu key="lieu" t={t} commun={commun} valeur={brouillon.lieu} onValide={(lieu) => (changer({ lieu }), suivant())} erreurTexte={erreurTexte} />;

    case "date":
      return <EcranDate key="date" t={t} commun={commun} valeur={brouillon.date} onValide={(date) => (changer({ date }), suivant())} erreurTexte={erreurTexte} />;

    case "heure":
      return (
        <EcranHeure
          key="heure"
          t={t}
          commun={commun}
          date={brouillon.date ?? jourBenin()}
          valeur={brouillon.heure}
          onValide={(heure) => (changer({ heure }), suivant())}
          erreurTexte={erreurTexte}
        />
      );

    case "description":
      return (
        <EcranDescription
          key="description"
          t={t}
          commun={commun}
          valeur={brouillon.description}
          audio={audio}
          onAudio={changerAudio}
          onValide={(description) => (changer({ description }), suivant())}
          erreurTexte={erreurTexte}
        />
      );

    case "lien":
      return (
        <Ecran question={t.lien.question} aide={t.lien.aide} {...commun}>
          <div className="flex flex-col gap-3">
            {LIENS.map((l) => (
              <Bouton key={l} variante="choix" aria-pressed={brouillon.lien === l} onClick={() => (changer({ lien: l }), suivant())}>
                {t.lien[l]}
              </Bouton>
            ))}
          </div>
        </Ecran>
      );

    case "recap":
      return (
        <Recapitulatif
          t={t}
          personne={personne}
          brouillon={brouillon}
          commune={commune}
          photo={photo}
          audio={audio}
          onRetour={precedent}
          onModifier={modifier}
          onValide={() => (setDepuisRecap(false), aller("telephone"))}
        />
      );

    case "telephone":
      return (
        <EcranTelephone
          key="telephone"
          t={t}
          commun={commun}
          valeur={brouillon.telephone}
          onValide={(telephone) => (changer({ telephone }), suivant())}
          erreurTexte={erreurTexte}
        />
      );

    case "code":
      return <EcranCode key="code" t={t} commun={commun} telephone={brouillon.telephone} onValide={suivant} erreurTexte={erreurTexte} />;

    case "fin": {
      const g = brouillon.sexe ?? "inconnu";
      const exemple = `${site}/a/BJ-0000`;
      const message = remplir(partage[g], {
        nom: brouillon.nom.trim(),
        age: brouillon.age == null ? personne.ageInconnu : remplir(personne.age, { age: brouillon.age }),
        date: brouillon.date ? dateCourte(`${brouillon.date}T12:00:00+01:00`, "fr") : "",
        commune: commune?.nom ?? "",
        url: exemple,
      });
      return (
        <Ecran question={t.fin.titre}>
          <CircleCheck aria-hidden="true" className="size-12 text-retrouve" />
          <p className="border-l-4 border-police bg-police-pale px-3 py-2 text-lg">{t.fin.test}</p>
          <p className="text-lg">{remplir(t.fin.lien, { url: exemple })}</p>
          <div className="flex flex-col gap-2">
            <p className="font-bold">{t.fin.partage}</p>
            <p className="border-2 border-trait bg-blanc p-3">{message}</p>
          </div>
          <Link
            href="/"
            className="inline-flex min-h-tap w-full items-center justify-center gap-3 rounded-md border-2 border-encre bg-blanc px-5 py-3 text-lg font-bold no-underline hover:bg-papier"
          >
            <House aria-hidden="true" className="size-6" strokeWidth={2.25} />
            <span>{t.fin.accueil}</span>
          </Link>
          <Bouton icone={RotateCcw} variante="discret" onClick={() => void recommencer().then(() => aller("nom"))}>
            {t.fin.nouvelle}
          </Bouton>
        </Ecran>
      );
    }
  }
}

// --- Écrans avec saisie --------------------------------------------------------

type Commun = { progression?: string; libelleRetour: string; onRetour: () => void; libelleSuivant: string };
type PropsSaisie<V, R = V> = {
  t: T;
  commun: Commun;
  valeur: V;
  onValide: (valeur: R) => void;
  erreurTexte: (e: Erreur | null) => string | null;
};

/** État d'un champ : la valeur tapée et l'erreur affichée après « Continuer ». */
function useChamp<V>(initiale: V) {
  const [valeur, setValeur] = useState(initiale);
  const [erreur, setErreur] = useState<Erreur | null>(null);
  return { valeur, erreur, setErreur, changer: (v: V) => (setValeur(v), setErreur(null)) };
}

const propsErreur = (erreur: Erreur | null) =>
  erreur ? ({ "aria-invalid": true, "aria-describedby": "erreur" } as const) : {};

function EcranNom({ t, commun, valeur, onValide, erreurTexte }: PropsSaisie<string>) {
  const champ = useChamp(valeur);
  const valider = () => {
    const e = verifierNom(champ.valeur);
    if (e) return champ.setErreur(e);
    onValide(champ.valeur.trim().replace(/\s+/g, " "));
  };
  return (
    <Ecran question={t.nom.question} idChamp="nom" aide={t.nom.aide} {...commun} onSuivant={valider} erreur={erreurTexte(champ.erreur)} focusTitre={false}>
      <input
        id="nom"
        autoFocus
        autoComplete="off"
        autoCapitalize="words"
        enterKeyHint="next"
        maxLength={LIMITES.nomMax + 20}
        value={champ.valeur}
        onChange={(e) => champ.changer(e.target.value)}
        className={champTexte}
        {...propsErreur(champ.erreur)}
      />
    </Ecran>
  );
}

function EcranAge({ t, commun, valeur, onValide, erreurTexte }: PropsSaisie<number | null | undefined, number | null>) {
  const champ = useChamp(valeur == null ? "" : String(valeur));
  const valider = () => {
    const r = verifierAge(champ.valeur);
    if ("erreur" in r) return champ.setErreur(r.erreur);
    onValide(r.age);
  };
  return (
    <Ecran question={t.age.question} idChamp="age" aide={t.age.aide} {...commun} onSuivant={valider} erreur={erreurTexte(champ.erreur)} focusTitre={false}>
      <div className="flex items-center gap-3">
        <input
          id="age"
          autoFocus
          inputMode="numeric"
          pattern="[0-9]*"
          maxLength={3}
          enterKeyHint="next"
          value={champ.valeur}
          onChange={(e) => champ.changer(e.target.value.replace(/\D/g, ""))}
          className={`${champTexte} max-w-32 text-center text-2xl`}
          {...propsErreur(champ.erreur)}
        />
        <span className="text-xl">{t.age.unite}</span>
      </div>
      <Bouton variante="choix" aria-pressed={valeur === null} onClick={() => onValide(null)}>
        {t.age.inconnu}
      </Bouton>
    </Ecran>
  );
}

function EcranCommune({
  t,
  commun,
  communes,
  valeur,
  onChoix,
  erreurTexte,
}: {
  t: T;
  commun: Commun;
  communes: Commune[];
  valeur?: number;
  onChoix: (id: number) => void;
  erreurTexte: (e: Erreur | null) => string | null;
}) {
  const [erreur, setErreur] = useState<Erreur | null>(null);
  return (
    <Ecran
      question={t.commune.question}
      idChamp="commune"
      {...commun}
      onSuivant={() => (valeur ? onChoix(valeur) : setErreur("communeManquante"))}
      erreur={erreurTexte(erreur)}
      focusTitre={false}
    >
      <ChoixCommune t={t.commune} communes={communes} choisie={valeur} onChoix={onChoix} idChamp="commune" />
    </Ecran>
  );
}

function EcranLieu({ t, commun, valeur, onValide, erreurTexte }: PropsSaisie<string>) {
  const champ = useChamp(valeur);
  const valider = () => {
    const e = verifierLieu(champ.valeur);
    if (e) return champ.setErreur(e);
    onValide(champ.valeur.trim());
  };
  return (
    <Ecran question={t.lieu.question} idChamp="lieu" aide={t.lieu.aide} {...commun} onSuivant={valider} erreur={erreurTexte(champ.erreur)} focusTitre={false}>
      <input
        id="lieu"
        autoFocus
        autoComplete="off"
        enterKeyHint="next"
        placeholder={t.lieu.exemple}
        maxLength={LIMITES.lieuMax + 20}
        value={champ.valeur}
        onChange={(e) => champ.changer(e.target.value)}
        className={champTexte}
        {...propsErreur(champ.erreur)}
      />
    </Ecran>
  );
}

function EcranDate({ t, commun, valeur, onValide, erreurTexte }: PropsSaisie<string | undefined, string>) {
  const rapides = [
    { jours: 0, libelle: t.date.aujourdhui },
    { jours: -1, libelle: t.date.hier },
    { jours: -2, libelle: t.date.avantHier },
  ];
  const estRapide = valeur != null && rapides.some((r) => jourBenin(r.jours) === valeur);
  const [autre, setAutre] = useState(valeur != null && !estRapide);
  const champ = useChamp(valeur ?? "");
  const valider = () => {
    const e = verifierDate(champ.valeur);
    if (e) return champ.setErreur(e);
    onValide(champ.valeur);
  };
  return (
    <Ecran question={t.date.question} {...commun} onSuivant={autre ? valider : undefined} erreur={erreurTexte(champ.erreur)}>
      <div className="flex flex-col gap-3">
        {rapides.map((r) => {
          const jour = jourBenin(r.jours);
          return (
            <Bouton key={r.jours} variante="choix" aria-pressed={!autre && valeur === jour} onClick={() => onValide(jour)}>
              {`${r.libelle} — ${dateLongue(`${jour}T12:00:00+01:00`, "fr")}`}
            </Bouton>
          );
        })}
        <Bouton variante="choix" icone={CalendarDays} aria-pressed={autre} onClick={() => setAutre(true)}>
          {t.date.autre}
        </Bouton>
      </div>
      {autre && (
        <div className="flex flex-col gap-2">
          <label htmlFor="date" className="text-lg font-bold">
            {t.date.choisir}
          </label>
          <input
            id="date"
            type="date"
            autoFocus
            max={jourBenin()}
            min={jourBenin(-LIMITES.joursMax)}
            value={champ.valeur}
            onChange={(e) => champ.changer(e.target.value)}
            className={champTexte}
            {...propsErreur(champ.erreur)}
          />
        </div>
      )}
    </Ecran>
  );
}

function EcranHeure({ t, commun, date, valeur, onValide, erreurTexte }: PropsSaisie<string | undefined, string> & { date: string }) {
  const champ = useChamp(valeur ?? "");
  const valider = () => {
    const e = verifierHeure(date, champ.valeur);
    if (e) return champ.setErreur(e);
    onValide(champ.valeur);
  };
  return (
    <Ecran question={t.heure.question} idChamp="heure" aide={t.heure.aide} {...commun} onSuivant={valider} erreur={erreurTexte(champ.erreur)} focusTitre={false}>
      <input
        id="heure"
        type="time"
        autoFocus
        value={champ.valeur}
        onChange={(e) => champ.changer(e.target.value)}
        className={`${champTexte} max-w-48 text-2xl`}
        {...propsErreur(champ.erreur)}
      />
    </Ecran>
  );
}

function EcranDescription({
  t,
  commun,
  valeur,
  audio,
  onAudio,
  onValide,
  erreurTexte,
}: PropsSaisie<string> & { audio: Blob | null; onAudio: (a: Blob | null) => void }) {
  const champ = useChamp(valeur);
  const [enregistre, setEnregistre] = useState(false);
  const valider = () => {
    const e = verifierDescription(champ.valeur, !!audio);
    if (e) return champ.setErreur(e);
    onValide(champ.valeur.trim());
  };
  return (
    <Ecran
      question={t.description.question}
      aide={t.description.aide}
      {...commun}
      onSuivant={enregistre ? undefined : valider}
      erreur={erreurTexte(champ.erreur)}
    >
      <div className="flex flex-col gap-2">
        <label htmlFor="description" className="text-lg font-bold">
          {t.description.ecrire}
        </label>
        <textarea
          id="description"
          rows={5}
          placeholder={t.description.placeholder}
          value={champ.valeur}
          onChange={(e) => champ.changer(e.target.value)}
          className={`${champTexte} min-h-32`}
          {...propsErreur(champ.erreur)}
        />
        {champ.valeur.length > LIMITES.descriptionMax * 0.8 && (
          <p className="text-encre-douce">{remplir(t.description.caracteres, { n: champ.valeur.length, max: LIMITES.descriptionMax })}</p>
        )}
      </div>
      <p className="text-center text-lg font-bold" aria-hidden="true">
        — {t.description.ou} —
      </p>
      <EnregistreurVocal
        t={t.description}
        audio={audio}
        onAudio={(a) => (onAudio(a), champ.setErreur(null))}
        onEnCours={setEnregistre}
      />
    </Ecran>
  );
}

function EcranTelephone({ t, commun, valeur, onValide, erreurTexte }: PropsSaisie<string>) {
  const champ = useChamp(valeur ? valeur.replace(/^\+229/, "") : "");
  const valider = () => {
    const numero = normaliserTelephone(champ.valeur);
    if (!numero) return champ.setErreur("telephoneInvalide");
    onValide(numero);
  };
  return (
    <Ecran
      question={t.telephone.question}
      idChamp="telephone"
      aide={t.telephone.aide}
      {...commun}
      onSuivant={valider}
      libelleSuivant={t.telephone.recevoir}
      iconeSuivant={MessageSquare}
      erreur={erreurTexte(champ.erreur)}
      focusTitre={false}
    >
      <div className="flex items-stretch gap-2">
        <span className="flex items-center rounded-md border-2 border-trait bg-papier px-3 text-lg font-bold" aria-hidden="true">
          {t.telephone.indicatif}
        </span>
        <input
          id="telephone"
          type="tel"
          autoFocus
          inputMode="tel"
          autoComplete="tel-national"
          placeholder={t.telephone.exemple}
          value={champ.valeur}
          onChange={(e) => champ.changer(e.target.value)}
          className={`${champTexte} text-xl tracking-wide`}
          {...propsErreur(champ.erreur)}
        />
      </div>
    </Ecran>
  );
}

function EcranCode({
  t,
  commun,
  telephone,
  onValide,
  erreurTexte,
}: {
  t: T;
  commun: Commun;
  telephone: string;
  onValide: () => void;
  erreurTexte: (e: Erreur | null) => string | null;
}) {
  const champ = useChamp("");
  const valider = () => (champ.valeur === CODE_DE_TEST ? onValide() : champ.setErreur("codeInvalide"));
  return (
    <Ecran
      question={t.code.question}
      idChamp="code"
      aide={remplir(t.code.aide, { telephone: telephoneLisible(telephone) })}
      {...commun}
      onSuivant={valider}
      libelleSuivant={t.code.valider}
      iconeSuivant={Send}
      erreur={erreurTexte(champ.erreur)}
      focusTitre={false}
    >
      <p className="border-l-4 border-police bg-police-pale px-3 py-2 text-lg">{remplir(t.code.test, { code: CODE_DE_TEST })}</p>
      <input
        id="code"
        autoFocus
        inputMode="numeric"
        pattern="[0-9]*"
        autoComplete="one-time-code"
        maxLength={6}
        value={champ.valeur}
        onChange={(e) => champ.changer(e.target.value.replace(/\D/g, ""))}
        className={`${champTexte} max-w-48 text-center text-2xl tracking-[0.3em]`}
        {...propsErreur(champ.erreur)}
      />
    </Ecran>
  );
}

// --- Récapitulatif ---------------------------------------------------------------

function Recapitulatif({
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
  onModifier: (e: Etape) => void;
  onValide: () => void;
}) {
  const apercu = useAdresseFichier(photo);
  const sonAudio = useAdresseFichier(audio);
  const quand =
    b.date && b.heure ? `${dateLongue(instantDisparition(b.date, b.heure), "fr")}, ${heureLisible(instantDisparition(b.date, b.heure), "fr")}` : "";
  const lignes: { cle: Etape; titre: string; contenu: ReactNode }[] = [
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
      <dl className="flex flex-col border-2 border-encre bg-blanc">
        {lignes.map((l) => (
          <div key={l.cle} className="flex flex-col gap-1 border-b border-trait p-3 last:border-b-0">
            <div className="flex items-center justify-between gap-3">
              <dt className="font-bold text-encre-douce">{l.titre}</dt>
              <button type="button" onClick={() => onModifier(l.cle)} className="min-h-tap px-2 font-bold text-alerte-fonce underline underline-offset-4">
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

