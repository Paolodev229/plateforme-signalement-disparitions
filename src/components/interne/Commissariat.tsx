"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCheck, LoaderCircle, ShieldCheck, ShieldX } from "lucide-react";
import type { Dictionary } from "@/i18n/get-dictionary";
import type { Locale } from "@/i18n/config";
import type { AvisInterne } from "@/lib/client/equipe";
import type { ErreurEnvoi } from "@/lib/client/publication";
import { annoncerChangement } from "@/lib/actions/publication";
import { MessageErreur, champTexte, remplir } from "@/components/declaration/ui";
import { Acces, Attente, BarreEspace, FicheInterne, NumeroDeclarant, equipe, type TextesInterne } from "./commun";

type T = Dictionary["commissariat"];
const CONTROLES = ["plainte", "declarant", "photo", "infos"] as const;

/** Espace commissariat : demandes de vérification de sa zone, contrôles, badge. */
export function Commissariat({
  textes,
  t,
  lang,
  numeroPolice,
}: {
  textes: TextesInterne;
  t: T;
  lang: Locale;
  numeroPolice: string;
}) {
  return (
    <Acces
      textes={textes}
      titreConnexion={t.connexionTitre}
      titreConnexionEmail={t.connexionTitreEmail}
      roles={["commissariat"]}
      numeroPolice={numeroPolice}
    >
      {(profil) => (
        <Espace
          commissariatId={profil.commissariatId!}
          textes={textes}
          t={t}
          lang={lang}
          entete={(actualiser) => (
            <BarreEspace
              titre={t.titre}
              sousTitre={profil.commissariat ?? undefined}
              profil={profil}
              t={textes.t}
              onActualiser={actualiser}
            />
          )}
        />
      )}
    </Acces>
  );
}

function Espace({
  commissariatId,
  textes,
  t,
  lang,
  entete,
}: {
  commissariatId: string;
  textes: TextesInterne;
  t: T;
  lang: Locale;
  entete: (actualiser: () => void) => React.ReactNode;
}) {
  const [demandes, setDemandes] = useState<AvisInterne[] | null>(null);
  const [erreur, setErreur] = useState<ErreurEnvoi | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const charger = useCallback(async () => {
    const r = await (await equipe()).demandesVerification(commissariatId);
    setErreur(r.ok ? null : r.erreur);
    setDemandes(r.ok ? r.valeur : []);
  }, [commissariatId]);

  useEffect(() => {
    void (async () => {
      await equipe();
      await charger();
    })();
  }, [charger]);

  const apres = async (code: string, texte: string) => {
    setMessage(texte);
    void annoncerChangement(code).catch(() => {});
    await charger();
  };

  return (
    <div className="flex flex-col gap-5 pt-2">
      {entete(() => (setMessage(null), void charger()))}
      {!!demandes?.length && (
        <p className="font-bold">
          {demandes.length === 1 ? t.nombre.une : remplir(t.nombre.plusieurs, { n: demandes.length })}
        </p>
      )}
      {message && (
        <p role="status" className="flex items-center gap-2 rounded-md bg-vert-teinte p-3 font-bold text-vert-fonce">
          <CheckCheck aria-hidden="true" className="size-5" />
          {message}
        </p>
      )}
      {erreur && <MessageErreur id="erreur">{erreur === "reseau" ? textes.t.reseau : textes.t.erreur}</MessageErreur>}
      {!demandes ? (
        <Attente texte={textes.t.chargement} />
      ) : demandes.length === 0 ? (
        <p className="rounded-lg bg-surface p-4">{t.aucune}</p>
      ) : (
        demandes.map((a) => (
          <article key={a.id} className="flex flex-col gap-4 rounded-lg bg-surface p-4">
            <FicheInterne avis={a} textes={textes} lang={lang}>
              <NumeroDeclarant avisId={a.id} t={textes.t} />
            </FicheInterne>
            <Controle avis={a} t={t} textesErreur={textes.t} onFait={(texte) => apres(a.code, texte)} />
          </article>
        ))
      )}
    </div>
  );
}

function Controle({
  avis,
  t,
  textesErreur,
  onFait,
}: {
  avis: AvisInterne;
  t: T;
  textesErreur: TextesInterne["t"];
  onFait: (texte: string) => Promise<void>;
}) {
  const [coches, setCoches] = useState<Record<(typeof CONTROLES)[number], boolean>>({
    plainte: false,
    declarant: false,
    photo: false,
    infos: false,
  });
  const [refus, setRefus] = useState(false);
  const [motif, setMotif] = useState("");
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const tout = CONTROLES.every((c) => coches[c]);
  const idMotif = `refus-${avis.id}`;

  const agir = async (action: () => Promise<{ ok: boolean; erreur?: ErreurEnvoi }>, texte: string) => {
    setEnvoi(true);
    const r = await action();
    setEnvoi(false);
    if (!r.ok) return setErreur(r.erreur === "reseau" ? textesErreur.reseau : textesErreur.erreur);
    await onFait(texte);
  };

  return (
    <section className="flex flex-col gap-3 border-t border-trait pt-3">
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 font-bold">{t.controlesTitre}</legend>
        {CONTROLES.map((c) => (
          <label key={c} className="flex min-h-tap items-center gap-3 rounded-md bg-fond px-3 py-2">
            <input
              type="checkbox"
              checked={coches[c]}
              onChange={(e) => (setCoches({ ...coches, [c]: e.target.checked }), setErreur(null))}
              className="size-5 shrink-0 accent-vert"
            />
            {t.controles[c]}
          </label>
        ))}
      </fieldset>
      {erreur && <MessageErreur id={`erreur-${avis.id}`}>{erreur}</MessageErreur>}

      {!refus ? (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={envoi}
            aria-disabled={!tout}
            onClick={() =>
              tout
                ? agir(async () => (await equipe()).valider(avis.id, coches), t.validerFait)
                : setErreur(t.controlesManquants)
            }
            className={`inline-flex min-h-bouton items-center gap-2 rounded-md px-5 font-bold text-surface disabled:opacity-60 ${
              tout ? "bg-vert" : "bg-gris"
            }`}
          >
            {envoi ? (
              <LoaderCircle aria-hidden="true" className="size-5 animate-spin" />
            ) : (
              <ShieldCheck aria-hidden="true" className="size-5" />
            )}
            {t.valider}
          </button>
          <button
            type="button"
            onClick={() => (setRefus(true), setErreur(null))}
            className="inline-flex min-h-bouton items-center gap-2 rounded-md border-2 border-trait px-4 font-bold"
          >
            <ShieldX aria-hidden="true" className="size-5" />
            {t.refuser}
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <p className="text-sm text-encre-douce">{t.refuserAide}</p>
          <label htmlFor={idMotif} className="font-bold">
            {t.motifRefus}
          </label>
          <textarea
            id={idMotif}
            rows={2}
            value={motif}
            onChange={(e) => setMotif(e.target.value)}
            className={champTexte}
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={envoi}
              onClick={() =>
                motif.trim()
                  ? agir(async () => (await equipe()).refuser(avis.id, motif), t.refusFait)
                  : setErreur(t.motifManquant)
              }
              className="inline-flex min-h-bouton items-center gap-2 rounded-md bg-encre px-5 font-bold text-surface disabled:opacity-60"
            >
              {envoi && <LoaderCircle aria-hidden="true" className="size-5 animate-spin" />}
              {t.confirmerRefus}
            </button>
            <button
              type="button"
              onClick={() => (setRefus(false), setErreur(null))}
              className="inline-flex min-h-bouton items-center rounded-md px-4 font-bold underline"
            >
              {t.annuler}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
