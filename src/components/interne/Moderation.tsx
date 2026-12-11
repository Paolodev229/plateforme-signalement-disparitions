"use client";

import { useCallback, useEffect, useState } from "react";
import { ArchiveRestore, Ban, CheckCheck, EyeOff, Flag, LoaderCircle, Send } from "lucide-react";
import type { Dictionary } from "@/i18n/get-dictionary";
import type { Locale } from "@/i18n/config";
import type { AvisInterne, Decision, DossierModeration, MessageSignale } from "@/lib/client/equipe";
import type { ErreurEnvoi } from "@/lib/client/publication";
import { annoncerChangement } from "@/lib/actions/publication";
import { dateCourte, heure } from "@/lib/format";
import { MessageErreur, champTexte, remplir } from "@/components/declaration/ui";
import { Acces, Attente, BarreEspace, FicheInterne, NumeroDeclarant, equipe, type TextesInterne } from "./commun";

type T = Dictionary["moderation"];
type Motifs = Dictionary["signalement"]["motif"];

/** Espace de modération : file des signalements par avis, avis retirés. */
export function Moderation({
  textes,
  t,
  motifs,
  lang,
  numeroPolice,
}: {
  textes: TextesInterne;
  t: T;
  motifs: Motifs;
  lang: Locale;
  numeroPolice: string;
}) {
  return (
    <Acces
      textes={textes}
      titreConnexion={t.connexionTitre}
      titreConnexionEmail={t.connexionTitreEmail}
      roles={["moderateur", "admin"]}
      numeroPolice={numeroPolice}
    >
      {(profil) => (
        <Espace
          textes={textes}
          t={t}
          motifs={motifs}
          lang={lang}
          entete={(actualiser) => <BarreEspace titre={t.titre} profil={profil} t={textes.t} onActualiser={actualiser} />}
        />
      )}
    </Acces>
  );
}

function Espace({
  textes,
  t,
  motifs,
  lang,
  entete,
}: {
  textes: TextesInterne;
  t: T;
  motifs: Motifs;
  lang: Locale;
  entete: (actualiser: () => void) => React.ReactNode;
}) {
  const [onglet, setOnglet] = useState<"file" | "messages" | "retires">("file");
  const [file, setFile] = useState<DossierModeration[] | null>(null);
  const [messages, setMessages] = useState<MessageSignale[] | null>(null);
  const [retires, setRetires] = useState<AvisInterne[] | null>(null);
  const [erreur, setErreur] = useState<ErreurEnvoi | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const charger = useCallback(async () => {
    const e = await equipe();
    const [f, m, r] = await Promise.all([e.fileSignalements(), e.messagesSignales(), e.avisRetires()]);
    setErreur(!f.ok ? f.erreur : !m.ok ? m.erreur : !r.ok ? r.erreur : null);
    setFile(f.ok ? f.valeur : []);
    setMessages(m.ok ? m.valeur : []);
    setRetires(r.ok ? r.valeur : []);
  }, []);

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

  const onglets = [
    { id: "file" as const, libelle: t.onglets.file, n: file?.length },
    { id: "messages" as const, libelle: t.onglets.messages, n: messages?.length },
    { id: "retires" as const, libelle: t.onglets.retires, n: retires?.length },
  ];

  return (
    <div className="flex flex-col gap-5 pt-2">
      {entete(() => (setMessage(null), void charger()))}

      <div role="tablist" className="flex flex-wrap gap-2">
        {onglets.map((o) => (
          <button
            key={o.id}
            type="button"
            role="tab"
            aria-selected={onglet === o.id}
            onClick={() => (setOnglet(o.id), setMessage(null))}
            className="inline-flex min-h-tap items-center gap-2 rounded-full border-2 border-trait bg-surface px-4 font-bold aria-selected:border-encre aria-selected:bg-encre aria-selected:text-surface"
          >
            {o.libelle}
            {o.n != null && <span className="text-sm">({o.n})</span>}
          </button>
        ))}
      </div>

      {message && (
        <p role="status" className="flex items-center gap-2 rounded-md bg-vert-teinte p-3 font-bold text-vert-fonce">
          <CheckCheck aria-hidden="true" className="size-5" />
          {message}
        </p>
      )}
      {erreur && <MessageErreur id="erreur">{erreur === "reseau" ? textes.t.reseau : textes.t.erreur}</MessageErreur>}

      {onglet === "file" &&
        (!file ? (
          <Attente texte={textes.t.chargement} />
        ) : file.length === 0 ? (
          <p className="rounded-lg bg-surface p-4">{t.aucun}</p>
        ) : (
          file.map((d) => (
            <article key={d.avis.id} className="flex flex-col gap-4 rounded-lg bg-surface p-4">
              <FicheInterne avis={d.avis} textes={textes} lang={lang}>
                <NumeroDeclarant avisId={d.avis.id} t={textes.t} />
              </FicheInterne>
              <section className="flex flex-col gap-2 border-t border-trait pt-3">
                <h3 className="flex items-center gap-2 font-bold text-rouge-fonce">
                  <Flag aria-hidden="true" className="size-5" />
                  {d.signalements.length === 1 ? t.nombre.un : remplir(t.nombre.plusieurs, { n: d.signalements.length })}
                </h3>
                <ul className="flex flex-col gap-2">
                  {d.signalements.map((s) => (
                    <li key={s.id} className="rounded-md bg-fond p-3">
                      <p className="font-bold">{motifs[s.motif]}</p>
                      <p className="whitespace-pre-line">{s.commentaire || <span className="text-gris">{t.sansCommentaire}</span>}</p>
                      <p className="text-sm text-gris">
                        {remplir(t.recuLe, { date: `${dateCourte(s.recuLe, lang)}, ${heure(s.recuLe, lang)}` })}
                      </p>
                    </li>
                  ))}
                </ul>
              </section>
              <Decisions
                avis={d.avis}
                t={t}
                onFait={(texte) => apres(d.avis.code, texte)}
                textesErreur={textes.t}
              />
            </article>
          ))
        ))}

      {onglet === "messages" &&
        (!messages ? (
          <Attente texte={textes.t.chargement} />
        ) : messages.length === 0 ? (
          <p className="rounded-lg bg-surface p-4">{t.messages.aucun}</p>
        ) : (
          messages.map((m) => (
            <MessageSignaleCarte
              key={m.id}
              m={m}
              t={t}
              motifs={motifs}
              lang={lang}
              textesErreur={textes.t}
              onFait={async () => (setMessage(t.fait), await charger())}
            />
          ))
        ))}

      {onglet === "retires" &&
        (!retires ? (
          <Attente texte={textes.t.chargement} />
        ) : retires.length === 0 ? (
          <p className="rounded-lg bg-surface p-4">{t.aucunRetire}</p>
        ) : (
          retires.map((a) => (
            <article key={a.id} className="flex flex-col gap-4 rounded-lg bg-surface p-4">
              <FicheInterne avis={a} textes={textes} lang={lang}>
                {a.photo_archivee && <p className="text-sm text-gris">{t.photoArchivee}</p>}
                <RemettreEnLigne avis={a} t={t} onFait={() => apres(a.code, t.remettreFait)} textesErreur={textes.t} />
              </FicheInterne>
            </article>
          ))
        ))}
    </div>
  );
}

const DECISIONS: { id: Decision; icone: typeof EyeOff }[] = [
  { id: "garde_en_ligne", icone: CheckCheck },
  { id: "avis_retire", icone: EyeOff },
  { id: "transmis_inf", icone: Send },
];

function Decisions({
  avis,
  t,
  onFait,
  textesErreur,
}: {
  avis: AvisInterne;
  t: T;
  onFait: (texte: string) => Promise<void>;
  textesErreur: TextesInterne["t"];
}) {
  const [choix, setChoix] = useState<Decision | null>(null);
  const [motif, setMotif] = useState("");
  const [bannir, setBannir] = useState(false);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const libelle = { garde_en_ligne: t.garder, avis_retire: t.retirer, transmis_inf: t.transmettre };
  const id = `motif-${avis.id}`;

  return (
    <section className="flex flex-col gap-3 border-t border-trait pt-3">
      <h3 className="font-bold">{t.decisionTitre}</h3>
      <div className="flex flex-wrap gap-2">
        {DECISIONS.map(({ id: d, icone: Icone }) => (
          <button
            key={d}
            type="button"
            aria-pressed={choix === d}
            onClick={() => (setChoix(d), setErreur(null))}
            className={`inline-flex min-h-tap items-center gap-2 rounded-md border-2 px-4 font-bold aria-pressed:border-encre aria-pressed:bg-encre aria-pressed:text-surface ${
              d === "avis_retire" ? "border-rouge text-rouge-fonce" : "border-trait"
            }`}
          >
            <Icone aria-hidden="true" className="size-5" strokeWidth={2.4} />
            {libelle[d]}
          </button>
        ))}
      </div>

      {choix && (
        <div className="flex flex-col gap-3">
          {choix === "transmis_inf" && <p className="text-sm text-encre-douce">{t.transmettreAide}</p>}
          <label htmlFor={id} className="font-bold">
            {choix === "avis_retire" ? t.motifRetrait : t.motifNote}
          </label>
          <textarea
            id={id}
            rows={2}
            value={motif}
            onChange={(e) => setMotif(e.target.value)}
            placeholder={t.motifPlaceholder}
            aria-invalid={!!erreur}
            className={champTexte}
          />
          {choix !== "garde_en_ligne" && (
            <label className="flex items-start gap-3">
              <input
                type="checkbox"
                checked={bannir}
                onChange={(e) => setBannir(e.target.checked)}
                className="mt-1 size-5 shrink-0 accent-rouge"
              />
              <span>
                <span className="flex items-center gap-1.5 font-bold">
                  <Ban aria-hidden="true" className="size-4" />
                  {t.bannir}
                </span>
                <span className="text-sm text-gris">{t.bannirAide}</span>
              </span>
            </label>
          )}
          {erreur && <MessageErreur id={`erreur-${avis.id}`}>{erreur}</MessageErreur>}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={envoi}
              onClick={async () => {
                if (choix === "avis_retire" && !motif.trim()) return setErreur(t.motifManquant);
                setEnvoi(true);
                const r = await (await equipe()).traiterAvis(avis.id, choix, choix !== "garde_en_ligne" && bannir, motif);
                setEnvoi(false);
                if (!r.ok) return setErreur(r.erreur === "reseau" ? textesErreur.reseau : textesErreur.erreur);
                await onFait(t.fait);
              }}
              className={`inline-flex min-h-bouton items-center gap-2 rounded-md px-5 font-bold text-surface disabled:opacity-60 ${
                choix === "avis_retire" ? "bg-rouge" : "bg-encre"
              }`}
            >
              {envoi && <LoaderCircle aria-hidden="true" className="size-5 animate-spin" />}
              {remplir(t.confirmer, { decision: libelle[choix] })}
            </button>
            <button
              type="button"
              onClick={() => (setChoix(null), setErreur(null))}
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

function MessageSignaleCarte({
  m,
  t,
  motifs,
  lang,
  textesErreur,
  onFait,
}: {
  m: MessageSignale;
  t: T;
  motifs: Motifs;
  lang: Locale;
  textesErreur: TextesInterne["t"];
  onFait: () => Promise<void>;
}) {
  const [bannir, setBannir] = useState(false);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const decider = async (decision: "garde_en_ligne" | "transmis_inf") => {
    setEnvoi(true);
    const r = await (await equipe()).traiterMessage(m.id, decision, bannir, motifs[m.motif]);
    setEnvoi(false);
    if (!r.ok) return setErreur(r.erreur === "reseau" ? textesErreur.reseau : textesErreur.erreur);
    await onFait();
  };
  const quand = (iso: string) => `${dateCourte(iso, lang)}, ${heure(iso, lang)}`;
  return (
    <article className="flex flex-col gap-3 rounded-lg bg-surface p-4">
      <h3 className="flex items-center gap-2 font-bold text-rouge-fonce">
        <Flag aria-hidden="true" className="size-5 shrink-0" />
        {motifs[m.motif]}
      </h3>
      <p className="text-sm text-gris">{remplir(t.messages.titre, { nom: m.avisNom, code: m.avisCode })}</p>
      <blockquote className="whitespace-pre-line rounded-md bg-fond p-3">
        {m.texte || <span className="text-gris">{t.sansCommentaire}</span>}
        {m.lieu && <span className="mt-1 block font-bold">{m.lieu}</span>}
      </blockquote>
      {m.audio && <p className="text-sm text-gris">{t.messages.audio}</p>}
      <p className="text-sm text-gris">
        {remplir(t.messages.envoyeLe, { date: quand(m.envoyeLe) })} · {remplir(t.recuLe, { date: quand(m.recuLe) })}
      </p>
      {m.commentaire && (
        <p>
          <span className="font-bold">{t.messages.commentaire}</span> {m.commentaire}
        </p>
      )}
      <label className="flex items-start gap-3">
        <input type="checkbox" checked={bannir} onChange={(e) => setBannir(e.target.checked)} className="mt-1 size-5 shrink-0 accent-rouge" />
        <span>
          <span className="flex items-center gap-1.5 font-bold">
            <Ban aria-hidden="true" className="size-4" />
            {t.messages.bannir}
          </span>
          <span className="text-sm text-gris">{t.messages.bannirAide}</span>
        </span>
      </label>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={envoi}
          onClick={() => decider("garde_en_ligne")}
          className="inline-flex min-h-bouton items-center gap-2 rounded-md bg-encre px-5 font-bold text-surface disabled:opacity-60"
        >
          {envoi ? <LoaderCircle aria-hidden="true" className="size-5 animate-spin" /> : <CheckCheck aria-hidden="true" className="size-5" />}
          {t.messages.classer}
        </button>
        <button
          type="button"
          disabled={envoi}
          onClick={() => decider("transmis_inf")}
          className="inline-flex min-h-bouton items-center gap-2 rounded-md border-2 border-trait px-5 font-bold disabled:opacity-60"
        >
          <Send aria-hidden="true" className="size-5" />
          {t.messages.transmettre}
        </button>
      </div>
      {erreur && <MessageErreur id={`erreur-message-${m.id}`}>{erreur}</MessageErreur>}
    </article>
  );
}

function RemettreEnLigne({
  avis,
  t,
  onFait,
  textesErreur,
}: {
  avis: AvisInterne;
  t: T;
  onFait: () => Promise<void>;
  textesErreur: TextesInterne["t"];
}) {
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        disabled={envoi}
        onClick={async () => {
          setEnvoi(true);
          const r = await (await equipe()).remettreEnLigne(avis.id);
          setEnvoi(false);
          if (!r.ok) return setErreur(r.erreur === "reseau" ? textesErreur.reseau : textesErreur.erreur);
          await onFait();
        }}
        className="inline-flex min-h-tap items-center gap-2 self-start rounded-md border-2 border-trait px-4 font-bold disabled:opacity-60"
      >
        {envoi ? (
          <LoaderCircle aria-hidden="true" className="size-5 animate-spin" />
        ) : (
          <ArchiveRestore aria-hidden="true" className="size-5" />
        )}
        {t.remettre}
      </button>
      {erreur && <MessageErreur id={`erreur-remise-${avis.id}`}>{erreur}</MessageErreur>}
    </div>
  );
}
