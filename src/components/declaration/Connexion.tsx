"use client";

import { useEffect, useState } from "react";
import { MessageSquare, Phone, RotateCcw, Send } from "lucide-react";
import type { ErreurEnvoi } from "@/lib/client/publication";
import type { Dictionary } from "@/i18n/get-dictionary";
import { normaliserTelephone, telephoneLisible, type Erreur } from "@/lib/declaration";
import { Bouton, Ecran, champTexte, remplir } from "./ui";

/**
 * Connexion par numéro de téléphone et code : écrans partagés par la déclaration,
 * l'envoi d'une information, le signalement d'un avis et « Mes avis ».
 */

type T = Dictionary["declaration"];

/** Délai avant de pouvoir redemander un code (identique à la configuration de Supabase Auth). */
export const DELAI_NOUVEAU_CODE = 60;

export type Commun = {
  progression?: { n: number; total: number; libelle: string };
  surtitre?: string;
  libelleRetour: string;
  onRetour?: () => void;
  libelleSuivant: string;
};

const propsErreur = (erreur: Erreur | null) =>
  erreur ? ({ "aria-invalid": true, "aria-describedby": "erreur" } as const) : {};

export function EcranTelephone({
  t,
  commun,
  valeur,
  onValide,
  erreurTexte,
}: {
  t: T;
  commun: Commun;
  valeur: string;
  onValide: (telephone: string) => Promise<ErreurEnvoi | null>;
  erreurTexte: (e: Erreur | null) => string | null;
}) {
  const [saisie, setSaisie] = useState(valeur ? valeur.replace(/^\+229/, "") : "");
  const [erreurSaisie, setErreurSaisie] = useState<Erreur | null>(null);
  const champ = {
    valeur: saisie,
    erreur: erreurSaisie,
    setErreur: setErreurSaisie,
    changer: (v: string) => (setSaisie(v), setErreurSaisie(null)),
  };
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

export function EcranCode({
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
