"use client";

import { Suspense, lazy, useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, MessageSquare, Phone, Play, RotateCcw, Send } from "lucide-react";
import { annoncerPublication } from "@/lib/actions/publication";
import type { ErreurEnvoi } from "@/lib/client/publication";
import type { Dictionary } from "@/i18n/get-dictionary";
import type { Commune } from "@/lib/communes";
import {
  BROUILLON_VIDE,
  LIENS,
  LIMITES,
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
import { dateLongue } from "@/lib/format";
import { ChampPhoto } from "./ChampPhoto";
import { ChoixCommune } from "./ChoixCommune";
import { EnregistreurVocal } from "./EnregistreurVocal";
import { Bouton, Ecran, champTexte, remplir } from "./ui";

type T = Dictionary["declaration"];

const ORDRE = [
  "debut",
  "photo",
  "nom",
  "age",
  "sexe",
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

/** Délai avant de pouvoir redemander un code (identique à la configuration de Supabase Auth). */
const DELAI_NOUVEAU_CODE = 60;
const publication = () => import("@/lib/client/publication");
const Recapitulatif = lazy(() => import("./Recapitulatif"));
const Confirmation = lazy(() => import("./Confirmation"));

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
  /** Le numéro est déjà confirmé sur ce téléphone (session ouverte) : pas besoin de code. */
  const [sansCode, setSansCode] = useState(false);
  const [dernierEnvoi, setDernierEnvoi] = useState(0);
  const [statut, setStatut] = useState<"verification" | "envoiFichiers" | "publication" | null>(null);
  const [codePublie, setCodePublie] = useState<string | null>(null);
  const publie = useRef(false);
  const pret = useRef(false);
  const router = useRouter();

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
        setReprise(ORDRE.includes(sauvegarde.etape as Etape) ? (sauvegarde.etape as Etape) : "photo");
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
    if (!pret.current || etape === "debut" || (publie.current && etape !== "fin")) return;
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
      // Après la publication, revenir en arrière quitte le formulaire (pas de deuxième publication).
      if (publie.current) return router.replace("/");
      const cible = e.state?.etape as Etape | undefined;
      setEtape(cible && ORDRE.includes(cible) ? cible : "debut");
    };
    window.addEventListener("popstate", surRetour);
    return () => window.removeEventListener("popstate", surRetour);
  }, [router]);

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
    setCodePublie(null);
    publie.current = false;
  }

  // --- Connexion par SMS et publication ------------------------------------------
  async function demanderCode(telephone: string): Promise<ErreurEnvoi | null> {
    const p = await publication();
    if (await p.dejaConnecte(telephone)) {
      setSansCode(true);
      return null;
    }
    setSansCode(false);
    const r = await p.envoyerCode(telephone);
    if (!r.ok) return r.erreur;
    setDernierEnvoi(Date.now());
    return null;
  }

  async function verifierEtPublier(code: string | null): Promise<ErreurEnvoi | null> {
    const p = await publication();
    try {
      if (code !== null) {
        setStatut("verification");
        const v = await p.verifierCode(brouillon.telephone, code);
        if (!v.ok) return v.erreur;
        setSansCode(true); // le code est utilisé : un nouvel essai se fait sans code
      }
      if (!commune) return "inconnue";
      const id = brouillon.id ?? crypto.randomUUID();
      if (!brouillon.id) changer({ id });
      setStatut(photo || audio ? "envoiFichiers" : "publication");
      const r = await p.publier({ ...brouillon, id }, commune, photo, audio);
      if (!r.ok) return r.erreur;
      publie.current = true;
      setCodePublie(r.valeur);
      void annoncerPublication(r.valeur).catch(() => {});
      aller("fin");
      return null;
    } finally {
      setStatut(null);
    }
  }

  const numero = NUMEROTEES.indexOf(etape as (typeof NUMEROTEES)[number]);
  const prenom = brouillon.nom.trim().split(" ")[0];
  const commun = {
    progression:
      numero >= 0
        ? { n: numero + 1, total: NUMEROTEES.length, libelle: remplir(t.progression, { n: numero + 1, total: NUMEROTEES.length }) }
        : undefined,
    // Le prénom n'est connu qu'après l'écran « nom » (la photo vient avant).
    surtitre: numero > NUMEROTEES.indexOf("nom") && numero < NUMEROTEES.indexOf("telephone") ? prenom : undefined,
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
          <div className="flex flex-col items-start gap-3 rounded-md bg-rouge-teinte p-4">
            <p>{t.debut.urgence}</p>
            <a
              href={`tel:${numeroPolice}`}
              className="inline-flex min-h-tap items-center gap-2 rounded-sm bg-surface px-4 font-bold text-encre no-underline"
            >
              <Phone aria-hidden="true" className="size-5 shrink-0 text-rouge" strokeWidth={2.4} />
              {remplir(t.debut.appeler, { numero: numeroPolice })}
            </a>
          </div>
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
            <Bouton icone={Play} onClick={() => aller("photo")}>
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
        <Suspense fallback={null}>
          <Recapitulatif
          t={t}
          personne={personne}
          brouillon={brouillon}
          commune={commune}
          photo={photo}
          audio={audio}
          onRetour={precedent}
          onModifier={(cle) => modifier(cle)}
          onValide={() => (setDepuisRecap(false), aller("telephone"))}
        />
        </Suspense>
      );

    case "telephone":
      return (
        <EcranTelephone
          key="telephone"
          t={t}
          commun={commun}
          valeur={brouillon.telephone}
          onValide={async (telephone) => {
            const erreur = await demanderCode(telephone);
            if (erreur) return erreur;
            changer({ telephone });
            suivant();
            return null;
          }}
          erreurTexte={erreurTexte}
        />
      );

    case "code":
      return (
        <EcranCode
          key="code"
          t={t}
          commun={commun}
          telephone={brouillon.telephone}
          sansCode={sansCode}
          dernierEnvoi={dernierEnvoi}
          statut={statut}
          numeroPolice={numeroPolice}
          onValide={verifierEtPublier}
          onRenvoyer={() => demanderCode(brouillon.telephone)}
          onAutreNumero={precedent}
        />
      );

    case "fin":
      return codePublie ? (
        <Suspense fallback={null}>
          <Confirmation
          t={t.fin}
          url={`${site}/a/${codePublie}`}
          code={codePublie}
          brouillon={brouillon}
          personne={personne}
          partage={partage}
          commune={commune}
          photo={photo}
          onNouvelle={() => void recommencer().then(() => aller("photo"))}
        />
        </Suspense>
      ) : null;
  }
}

// --- Écrans avec saisie --------------------------------------------------------

type Commun = {
  progression?: { n: number; total: number; libelle: string };
  surtitre?: string;
  libelleRetour: string;
  onRetour: () => void;
  libelleSuivant: string;
};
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

function EcranTelephone({
  t,
  commun,
  valeur,
  onValide,
  erreurTexte,
}: Omit<PropsSaisie<string>, "onValide"> & { onValide: (telephone: string) => Promise<ErreurEnvoi | null> }) {
  const champ = useChamp(valeur ? valeur.replace(/^\+229/, "") : "");
  const [envoi, setEnvoi] = useState(false);
  const [erreurEnvoi, setErreurEnvoi] = useState<ErreurEnvoi | null>(null);
  const valider = async () => {
    const numero = normaliserTelephone(champ.valeur);
    if (!numero) return champ.setErreur("telephoneInvalide");
    setEnvoi(true);
    setErreurEnvoi(null);
    try {
      setErreurEnvoi(await onValide(numero));
    } catch {
      setErreurEnvoi("reseau");
    } finally {
      setEnvoi(false);
    }
  };
  return (
    <Ecran
      question={t.telephone.question}
      idChamp="telephone"
      aide={t.telephone.aide}
      {...commun}
      onSuivant={() => void valider()}
      libelleSuivant={envoi ? t.telephone.envoi : t.telephone.recevoir}
      iconeSuivant={MessageSquare}
      erreur={erreurTexte(champ.erreur) ?? (erreurEnvoi ? t.envoi[erreurEnvoi] : null)}
      occupe={envoi}
      focusTitre={false}
    >
      <div className="flex items-stretch gap-2">
        <span className="flex items-center rounded-md bg-surface px-4 text-lg font-bold" aria-hidden="true">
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
          onChange={(e) => (champ.changer(e.target.value), setErreurEnvoi(null))}
          className={`${champTexte} text-xl tracking-wide`}
          {...propsErreur(champ.erreur ?? (erreurEnvoi ? "telephoneInvalide" : null))}
        />
      </div>
    </Ecran>
  );
}

function EcranCode({
  t,
  commun,
  telephone,
  sansCode,
  dernierEnvoi,
  statut,
  numeroPolice,
  onValide,
  onRenvoyer,
  onAutreNumero,
}: {
  t: T;
  commun: Commun;
  telephone: string;
  sansCode: boolean;
  dernierEnvoi: number;
  statut: "verification" | "envoiFichiers" | "publication" | null;
  numeroPolice: string;
  onValide: (code: string | null) => Promise<ErreurEnvoi | null>;
  onRenvoyer: () => Promise<ErreurEnvoi | null>;
  onAutreNumero: () => void;
}) {
  const [code, setCode] = useState("");
  const [erreur, setErreur] = useState<ErreurEnvoi | null>(null);
  const [renvoye, setRenvoye] = useState(false);
  const [maintenant, setMaintenant] = useState(() => Date.now());
  useEffect(() => {
    const minuterie = setInterval(() => setMaintenant(Date.now()), 1000);
    return () => clearInterval(minuterie);
  }, []);
  const attente = Math.max(0, DELAI_NOUVEAU_CODE - Math.floor((maintenant - dernierEnvoi) / 1000));

  const valider = async () => {
    if (!sansCode && code.length < 6) return setErreur("codeInvalide");
    setErreur(null);
    try {
      setErreur(await onValide(sansCode ? null : code));
    } catch {
      setErreur("reseau");
    }
  };
  const renvoyer = async () => {
    setErreur(null);
    setRenvoye(false);
    const e = await onRenvoyer().catch(() => "reseau" as const);
    if (e) setErreur(e);
    else {
      setRenvoye(true);
      setCode("");
    }
  };

  const occupe = statut !== null;
  const libelle = statut ? t.code[statut] : erreur && sansCode ? t.code.reessayer : t.code.valider;
  const texteErreur = erreur ? remplir(t.envoi[erreur], { numero: numeroPolice }) : null;

  return (
    <Ecran
      question={sansCode ? t.recap.pret : t.code.question}
      idChamp={sansCode ? undefined : "code"}
      aide={sansCode ? t.code.dejaConnecte : remplir(t.code.aide, { telephone: telephoneLisible(telephone) })}
      {...commun}
      onSuivant={() => void valider()}
      libelleSuivant={libelle}
      iconeSuivant={Send}
      erreur={texteErreur}
      occupe={occupe}
      focusTitre={sansCode}
    >
      {!sansCode && (
        <>
          <input
            id="code"
            autoFocus
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete="one-time-code"
            maxLength={6}
            value={code}
            onChange={(e) => (setCode(e.target.value.replace(/\D/g, "")), setErreur(null))}
            className={`${champTexte} max-w-56 text-center font-titre text-3xl tracking-[0.3em]`}
            {...propsErreur(erreur === "codeInvalide" ? "telephoneInvalide" : null)}
          />
          {renvoye && (
            <p role="status" className="font-bold text-vert">
              {t.code.renvoye}
            </p>
          )}
          <div className="flex flex-col gap-1">
            {attente > 0 ? (
              <p className="min-h-tap content-center text-gris">{remplir(t.code.renvoyerDans, { n: attente })}</p>
            ) : (
              <Bouton icone={RotateCcw} variante="discret" onClick={() => void renvoyer()} disabled={occupe} className="justify-start px-0!">
                {t.code.renvoyer}
              </Bouton>
            )}
            <Bouton icone={Phone} variante="discret" onClick={onAutreNumero} disabled={occupe} className="justify-start px-0!">
              {t.code.autreNumero}
            </Bouton>
          </div>
        </>
      )}
    </Ecran>
  );
}

