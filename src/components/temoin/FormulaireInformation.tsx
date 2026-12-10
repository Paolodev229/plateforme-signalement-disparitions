"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, MessageCircle, Phone, Plus, UserRound, EyeOff } from "lucide-react";
import type { Dictionary } from "@/i18n/get-dictionary";
import type { ErreurEnvoi } from "@/lib/client/publication";
import { EcranCode, EcranIdentifiant, EcranTelephone, PAR_EMAIL, type Commun } from "@/components/declaration/Connexion";
import { textesConnexion, useConnexion } from "@/components/declaration/connexion-etat";
import { EnregistreurVocal } from "@/components/declaration/EnregistreurVocal";
import { Bouton, Ecran, champTexte, remplir } from "@/components/declaration/ui";
import { Avertissement } from "@/components/Avertissement";
import { SignatureDrapeau } from "@/components/SignatureDrapeau";

// « contact » : numéro de rappel, demandé seulement si l'identité est un e-mail et que le témoin accepte d'être rappelé.
const ORDRE = [
  "intro",
  "description",
  "lieu",
  "rappel",
  "contact",
  "telephone",
  "code",
  "fin",
] as const;
type Etape = (typeof ORDRE)[number];
const NUMEROTEES = ["description", "lieu", "rappel", "telephone", "code"] as const;

/**
 * Un témoin envoie une information à la famille : texte ou message vocal, lieu,
 * accord pour être rappelé (non par défaut), puis numéro confirmé par SMS.
 * Rien n'est affiché sur l'avis : seule la famille (et la modération) le lit.
 */
export function FormulaireInformation({
  t,
  td,
  avertissement,
  avis,
  numeroPolice,
}: {
  t: Dictionary["temoin"];
  td: Dictionary["declaration"];
  avertissement: Dictionary["avertissement"];
  avis: { id: string; code: string; prenom: string };
  numeroPolice: string;
}) {
  const [etape, setEtape] = useState<Etape>("intro");
  const [texte, setTexte] = useState("");
  const [audio, setAudio] = useState<Blob | null>(null);
  const [lieu, setLieu] = useState("");
  const [rappel, setRappel] = useState<boolean | null>(null);
  const [telephoneRappel, setTelephoneRappel] = useState("");
  const [erreurTexte, setErreurTexte] = useState(false);
  const [enregistre, setEnregistre] = useState(false);
  const [statut, setStatut] = useState<"verification" | "envoiFichiers" | "publication" | null>(null);
  const connexion = useConnexion();

  const aller = (e: Etape) => setEtape(e);
  const avecContact = PAR_EMAIL && rappel === true;
  const etapes = ORDRE.filter((e) => e !== "contact" || avecContact);
  const precedent = () => aller(etapes[Math.max(0, etapes.indexOf(etape) - 1)]);
  const numero = NUMEROTEES.indexOf(etape as (typeof NUMEROTEES)[number]);
  const commun: Commun = {
    progression:
      numero >= 0
        ? { n: numero + 1, total: NUMEROTEES.length, libelle: remplir(td.progression, { n: numero + 1, total: NUMEROTEES.length }) }
        : undefined,
    surtitre: remplir(t.surtitre, { nom: avis.prenom }),
    libelleRetour: td.retour,
    onRetour: precedent,
    libelleSuivant: td.continuer,
  };
  const tc = textesConnexion(td, {
    aide: t.telephoneAide,
    valider: t.envoyer,
    envoi: t.envoi,
    envoiFichiers: t.envoiAudio,
    pret: t.pret,
    reessayer: t.reessayer,
    limiteJour: t.limiteJour,
    compteBloque: t.compteBloque,
  });

  async function verifierEtEnvoyer(code: string | null): Promise<ErreurEnvoi | null> {
    try {
      setStatut("verification");
      const e = await connexion.verifier(code);
      if (e) return e;
      setStatut(audio ? "envoiFichiers" : "publication");
      const { envoyerInformation } = await import("@/lib/client/compte");
      const r = await envoyerInformation({
        avisId: avis.id,
        texte,
        lieu,
        rappel: !!rappel,
        telephoneRappel: avecContact ? telephoneRappel : null,
        audio,
      });
      if (!r.ok) return r.erreur;
      aller("fin");
      return null;
    } finally {
      setStatut(null);
    }
  }

  function recommencer() {
    setTexte("");
    setAudio(null);
    setLieu("");
    setRappel(null);
    aller("description");
  }

  switch (etape) {
    case "intro":
      return (
        <Ecran question={remplir(t.introTitre, { nom: avis.prenom })} focusTitre={false}>
          <p className="text-lg">{t.introTexte}</p>
          <div className="flex flex-col items-start gap-3 rounded-md bg-rouge-teinte p-4">
            <p>{remplir(t.danger, { numero: numeroPolice })}</p>
            <a
              href={`tel:${numeroPolice}`}
              className="inline-flex min-h-tap items-center gap-2 rounded-sm bg-surface px-4 font-bold text-encre no-underline"
            >
              <Phone aria-hidden="true" className="size-5 shrink-0 text-rouge" strokeWidth={2.4} />
              {remplir(t.appeler, { numero: numeroPolice })}
            </a>
          </div>
          <Avertissement titre={avertissement.arnaque} detail={avertissement.arnaqueDetail} />
          <Bouton icone={MessageCircle} onClick={() => aller("description")}>
            {t.commencer}
          </Bouton>
          <Link href={`/a/${avis.code}`} className="inline-flex min-h-tap items-center gap-2 font-bold">
            <ArrowLeft aria-hidden="true" className="size-5" strokeWidth={2.4} />
            {t.retourAvis}
          </Link>
        </Ecran>
      );

    case "description":
      return (
        <Ecran
          question={t.description.question}
          aide={t.description.aide}
          {...commun}
          onSuivant={
            enregistre
              ? undefined
              : () => {
                  if (!texte.trim() && !audio) return setErreurTexte(true);
                  aller("lieu");
                }
          }
          erreur={erreurTexte ? td.erreurs.descriptionManquante : null}
        >
          <div className="flex flex-col gap-2">
            <label htmlFor="texte" className="text-lg font-bold">
              {td.description.ecrire}
            </label>
            <textarea
              id="texte"
              rows={5}
              maxLength={2000}
              placeholder={t.description.placeholder}
              value={texte}
              onChange={(e) => (setTexte(e.target.value), setErreurTexte(false))}
              className={`${champTexte} min-h-32`}
              {...(erreurTexte ? { "aria-invalid": true, "aria-describedby": "erreur" } : {})}
            />
          </div>
          <p className="text-center text-lg font-bold" aria-hidden="true">
            — {td.description.ou} —
          </p>
          <EnregistreurVocal
            t={td.description}
            audio={audio}
            onAudio={(a) => (setAudio(a), setErreurTexte(false))}
            onEnCours={setEnregistre}
          />
        </Ecran>
      );

    case "lieu":
      return (
        <Ecran question={t.lieu.question} idChamp="lieu" aide={t.lieu.aide} {...commun} onSuivant={() => aller("rappel")}>
          <input
            id="lieu"
            autoFocus
            maxLength={200}
            placeholder={t.lieu.placeholder}
            value={lieu}
            onChange={(e) => setLieu(e.target.value)}
            className={champTexte}
          />
          {!lieu.trim() && (
            <Bouton variante="discret" onClick={() => aller("rappel")}>
              {t.lieu.passer}
            </Bouton>
          )}
        </Ecran>
      );

    case "rappel":
      return (
        <Ecran question={t.rappel.question} aide={t.rappel.aide} {...commun}>
          <div className="flex flex-col gap-3">
            <Bouton
              variante="choix"
              icone={UserRound}
              aria-pressed={rappel === true}
              onClick={() => (
                setRappel(true),
                aller(PAR_EMAIL ? "contact" : "telephone")
              )}
            >
              {t.rappel.oui}
            </Bouton>
            <Bouton variante="choix" icone={EyeOff} aria-pressed={rappel === false} onClick={() => (setRappel(false), aller("telephone"))}>
              {t.rappel.non}
            </Bouton>
          </div>
        </Ecran>
      );

    case "contact":
      return (
        <EcranTelephone
          key="contact"
          t={{
            ...tc,
            telephone: { ...tc.telephone, aideContact: t.contactAide },
          }}
          commun={commun}
          valeur={telephoneRappel}
          contact
          onValide={async (tel) => {
            setTelephoneRappel(tel);
            aller("telephone");
            return null;
          }}
          erreurTexte={(e) => (e ? td.erreurs[e] : null)}
        />
      );

    case "telephone":
      return (
        <EcranIdentifiant
          key="telephone"
          t={tc}
          commun={commun}
          valeur={connexion.telephone}
          onValide={async (tel) => {
            const e = await connexion.demanderCode(tel);
            if (!e) aller("code");
            return e;
          }}
          erreurTexte={(e) => (e ? td.erreurs[e] : null)}
        />
      );

    case "code":
      return (
        <EcranCode
          key="code"
          t={tc}
          commun={commun}
          telephone={connexion.telephone}
          sansCode={connexion.sansCode}
          dernierEnvoi={connexion.dernierEnvoi}
          statut={statut}
          numeroPolice={numeroPolice}
          onValide={verifierEtEnvoyer}
          onRenvoyer={connexion.renvoyer}
          onAutreNumero={() => aller("telephone")}
        />
      );

    case "fin":
      return (
        <div className="flex flex-col gap-5 pt-4">
          <SignatureDrapeau />
          <span className="flex size-16 items-center justify-center rounded-md bg-vert">
            <Check aria-hidden="true" className="size-9 text-surface" strokeWidth={3} />
          </span>
          <h1 tabIndex={-1} className="text-3xl">
            {t.finTitre}
          </h1>
          <p className="text-lg">{t.finTexte}</p>
          <p className="font-bold">{rappel ? t.finRappel : t.finAnonyme}</p>
          <Link
            href={`/a/${avis.code}`}
            className="inline-flex min-h-bouton w-full items-center justify-center gap-2.5 rounded-md bg-encre px-5 text-lg font-bold text-surface no-underline"
          >
            <ArrowLeft aria-hidden="true" className="size-6" strokeWidth={2.25} />
            {t.retourAvis}
          </Link>
          <Bouton icone={Plus} variante="secondaire" onClick={recommencer}>
            {t.autre}
          </Bouton>
        </div>
      );
  }
}
