"use client";

import { useCallback, useEffect, useState } from "react";
import { lienWhatsapp } from "@/lib/partage";
import Link from "next/link";
import {
  ArrowLeft,
  ChevronRight,
  ExternalLink,
  Flag,
  HeartHandshake,
  ImagePlus,
  LoaderCircle,
  LogOut,
  MapPin,
  Megaphone,
  Phone,
  Share,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import type { Dictionary } from "@/i18n/get-dictionary";
import type { Locale } from "@/i18n/config";
import type { ErreurEnvoi } from "@/lib/client/publication";
import { adressePhoto } from "@/lib/client/media";
import type { Commissariat, InformationRecue, MonAvis } from "@/lib/client/compte";
import { annoncerChangement } from "@/lib/actions/publication";

/** Bibliothèque Supabase chargée seulement quand il le faut (budget 3G). */
const compte = () => import("@/lib/client/compte");
/** Une session existe-t-elle sur ce téléphone ? (cookie de Supabase, sans charger la bibliothèque) */
const sessionPresente = () => /(^|; )sb-[^=]+-auth-token/.test(document.cookie);
import { telephoneLisible } from "@/lib/declaration";
import { dateCourte, heure } from "@/lib/format";
import { ChampPhoto } from "@/components/declaration/ChampPhoto";
import { EcranCode, EcranIdentifiant, type Commun } from "@/components/declaration/Connexion";
import { textesConnexion, useConnexion } from "@/components/declaration/connexion-etat";
import { Bouton, MessageErreur, remplir } from "@/components/declaration/ui";

type T = Dictionary["mesAvis"];
type Textes = {
  t: T;
  td: Dictionary["declaration"];
  statuts: Dictionary["statut"];
  confiance: Dictionary["confiance"];
  personne: Dictionary["personne"];
  partage: Dictionary["partage"]["recherche"];
};

const g = (sexe: MonAvis["sexe"]) => (sexe ?? "inconnu") as "feminin" | "masculin" | "inconnu";

/**
 * « Mes avis » : le déclarant confirme son numéro, voit ses avis et les informations
 * reçues, ajoute la photo, demande la vérification police, marque la personne retrouvée.
 */
export function MesAvis({
  textes,
  lang,
  numeroPolice,
}: {
  textes: Textes;
  lang: Locale;
  numeroPolice: string;
}) {
  const { t, td } = textes;
  const [phase, setPhase] = useState<"chargement" | "telephone" | "code" | "liste">("chargement");
  const [numero, setNumero] = useState<string | null>(null);
  const [avis, setAvis] = useState<MonAvis[] | null>(null);
  const [ouvert, setOuvert] = useState<string | null>(null);
  const [erreur, setErreur] = useState<ErreurEnvoi | null>(null);
  const [statut, setStatut] = useState<"verification" | null>(null);
  const connexion = useConnexion();

  const charger = useCallback(async () => {
    const r = await (await compte()).mesAvis();
    if (r.ok) {
      setAvis(r.valeur);
      setErreur(null);
    } else setErreur(r.erreur);
  }, []);

  useEffect(() => {
    let actif = true;
    void (async () => {
      // Sans session, l'écran du numéro s'affiche sans télécharger Supabase.
      const n = sessionPresente() ? await (await compte()).numeroConnecte() : null;
      if (!actif) return;
      setNumero(n);
      setPhase(n ? "liste" : "telephone");
      if (n) await charger();
    })();
    return () => {
      actif = false;
    };
  }, [charger]);

  const tc = textesConnexion(td, {
    aide: t.connexionAide,
    valider: t.ouvrir,
    envoi: t.verification,
    pret: t.ouvrir,
    reessayer: t.ouvrir,
    limiteJour: td.envoi.limiteJour,
    compteBloque: td.envoi.compteBloque,
  });
  const commun: Commun = { libelleRetour: td.retour, onRetour: () => setPhase("telephone"), libelleSuivant: td.continuer };

  if (phase === "chargement") return <Attente texte={t.chargement} />;

  if (phase === "telephone")
    return (
      <EcranIdentifiant
        question={t.connexionTitreEmail}
        aideEmail={t.connexionAideEmail}
        key="telephone"
        t={{ ...tc, telephone: { ...tc.telephone, question: t.connexionTitre } }}
        commun={{ ...commun, onRetour: undefined }}
        valeur={connexion.telephone}
        onValide={async (tel) => {
          const e = await connexion.demanderCode(tel);
          if (!e) setPhase("code");
          return e;
        }}
        erreurTexte={(e) => (e ? td.erreurs[e] : null)}
      />
    );

  if (phase === "code")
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
        onValide={async (code) => {
          setStatut("verification");
          try {
            const e = await connexion.verifier(code);
            if (e) return e;
            setNumero(connexion.telephone);
            setPhase("liste");
            await charger();
            return null;
          } finally {
            setStatut(null);
          }
        }}
        onRenvoyer={connexion.renvoyer}
        onAutreNumero={() => setPhase("telephone")}
      />
    );

  const choisi = avis?.find((a) => a.id === ouvert);
  if (choisi)
    return (
      <Detail
        key={choisi.id}
        avis={choisi}
        textes={textes}
        lang={lang}
        onRetour={() => (setOuvert(null), void charger())}
        onChange={charger}
      />
    );

  return (
    <div className="flex flex-col gap-5 pt-2">
      <div className="flex flex-col gap-1">
        <h1 className="text-3xl">{t.titre}</h1>
        {numero && (
          <p className="text-gris">
            {remplir(t.connecteAvec, {
              telephone: numero.includes("@")
                ? numero
                : telephoneLisible(numero),
            })}
          </p>
        )}
      </div>

      {erreur && <MessageErreur id="erreur">{erreur === "reseau" ? t.reseau : t.erreur}</MessageErreur>}
      {!avis && !erreur && <Attente texte={t.chargement} />}

      {avis?.length === 0 && (
        <div className="flex flex-col gap-4 rounded-lg bg-surface p-4">
          <p className="text-lg">{t.aucun}</p>
          <Link
            href="/signaler"
            className="inline-flex min-h-bouton items-center justify-center gap-2.5 rounded-md bg-rouge px-5 text-lg font-bold text-surface no-underline"
          >
            <Megaphone aria-hidden="true" className="size-6" strokeWidth={2.25} />
            {t.signaler}
          </Link>
        </div>
      )}

      {!!avis?.length && (
        <ul className="flex flex-col gap-3">
          {avis.map((a) => (
            <li key={a.id}>
              <button
                type="button"
                onClick={() => setOuvert(a.id)}
                className="flex w-full items-center gap-3 rounded-lg bg-surface p-3 text-left"
              >
                <Vignette avis={a} />
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="font-bold leading-tight">
                    {a.nom}
                    {a.age != null && `, ${remplir(textes.personne.age, { age: a.age })}`}
                  </span>
                  <span className="text-sm text-gris">
                    {a.code} · <Statut avis={a} textes={textes} />
                  </span>
                  <span className={`text-sm font-bold ${a.nonLues ? "text-rouge" : "text-encre-douce"}`}>
                    {a.nonLues
                      ? a.nonLues === 1
                        ? t.nonLues.une
                        : remplir(t.nonLues.plusieurs, { n: a.nonLues })
                      : a.total === 0
                        ? t.informations.aucune
                        : a.total === 1
                          ? t.informations.une
                          : remplir(t.informations.plusieurs, { n: a.total })}
                  </span>
                </span>
                <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-gris" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <Bouton
        icone={LogOut}
        variante="discret"
        onClick={async () => {
          await (await compte()).deconnecter();
          setNumero(null);
          setAvis(null);
          setPhase("telephone");
        }}
      >
        {t.deconnecter}
      </Bouton>
    </div>
  );
}

function Attente({ texte }: { texte: string }) {
  return (
    <p role="status" className="flex items-center gap-3 pt-6 text-lg font-bold">
      <LoaderCircle aria-hidden="true" className="size-6 animate-spin" />
      {texte}
    </p>
  );
}

function Vignette({ avis }: { avis: MonAvis }) {
  return avis.photo ? (
    // eslint-disable-next-line @next/next/no-img-element -- photo déjà compressée
    <img src={adressePhoto(avis.photo, avis.photoReduites)} alt="" className="size-16 shrink-0 rounded-md bg-peche object-cover" />
  ) : (
    <span className="flex size-16 shrink-0 items-center justify-center rounded-md bg-peche">
      <UserRound aria-hidden="true" className="size-8 text-peche-fonce" />
    </span>
  );
}

function Statut({ avis, textes }: { avis: MonAvis; textes: Textes }) {
  if (avis.statut === "retire") return <span className="text-rouge-fonce">{textes.t.statutRetire}</span>;
  return (
    <span className={avis.statut === "retrouve" ? "font-bold text-vert" : undefined}>
      {textes.statuts[avis.statut][g(avis.sexe)]}
    </span>
  );
}

// --- Détail d'un avis ---------------------------------------------------------------

function Detail({
  avis,
  textes,
  lang,
  onRetour,
  onChange,
}: {
  avis: MonAvis;
  textes: Textes;
  lang: Locale;
  onRetour: () => void;
  onChange: () => Promise<void>;
}) {
  const { t } = textes;
  const [infos, setInfos] = useState<InformationRecue[] | null>(null);
  const [erreur, setErreur] = useState<ErreurEnvoi | null>(null);

  useEffect(() => {
    window.scrollTo({ top: 0 });
    void compte().then((c) => c.informationsRecues(avis.id)).then((r) => (r.ok ? setInfos(r.valeur) : setErreur(r.erreur)));
  }, [avis.id]);

  const apresChangement = async () => {
    void annoncerChangement(avis.code).catch(() => {});
    await onChange();
  };

  const enRecherche = avis.statut === "recherche";

  return (
    <div className="flex flex-col gap-6 pt-2">
      <button type="button" onClick={onRetour} className="inline-flex min-h-tap items-center gap-2 self-start rounded-full bg-surface pr-4 pl-3 font-bold">
        <ArrowLeft aria-hidden="true" className="size-5" strokeWidth={2.4} />
        {t.retour}
      </button>

      <div className="flex items-center gap-3">
        <Vignette avis={avis} />
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="text-2xl leading-tight">{avis.nom}</h1>
          <p className="text-sm text-gris">
            {avis.code} · <Statut avis={avis} textes={textes} />
          </p>
        </div>
      </div>

      {avis.statut !== "retire" && (
        <div className="flex gap-2.5">
          <Link
            href={`/a/${avis.code}`}
            className="flex min-h-tap flex-1 items-center justify-center gap-2 rounded-sm bg-surface px-2 font-bold text-encre no-underline"
          >
            <ExternalLink aria-hidden="true" className="size-4 shrink-0" strokeWidth={2.4} />
            {t.voirAvis}
          </Link>
          {enRecherche && (
            <a
              href={lienWhatsapp("mes-avis", avis.code)}
              className="flex min-h-tap flex-1 items-center justify-center gap-2 rounded-sm bg-vert-teinte px-2 font-bold text-vert-fonce no-underline"
            >
              <Share aria-hidden="true" className="size-4 shrink-0" strokeWidth={2.4} />
              {t.partager}
            </a>
          )}
        </div>
      )}

      <section aria-labelledby="titre-infos" className="flex flex-col gap-3">
        <h2 id="titre-infos" className="text-xl">
          {t.informationsTitre}
        </h2>
        <p className="text-sm text-encre-douce">{t.informationsAide}</p>
        {erreur && <MessageErreur id="erreur-infos">{erreur === "reseau" ? t.reseau : t.erreur}</MessageErreur>}
        {!infos && !erreur && <Attente texte={t.chargement} />}
        {infos?.length === 0 && <p className="rounded-lg bg-surface p-4">{t.aucuneInfo}</p>}
        {infos?.map((i) => <Information key={i.id} info={i} t={t} lang={lang} />)}
      </section>

      {enRecherche && (
        <section aria-labelledby="titre-actions" className="flex flex-col gap-4">
          <h2 id="titre-actions" className="text-xl">
            {t.actionsTitre}
          </h2>
          {!avis.photo && <AjoutPhoto avis={avis} textes={textes} onFait={apresChangement} />}
          <Verification avis={avis} textes={textes} onFait={apresChangement} />
          <Retrouve avis={avis} t={t} onFait={apresChangement} />
        </section>
      )}
    </div>
  );
}

function Information({ info, t, lang }: { info: InformationRecue; t: T; lang: Locale }) {
  const [telephone, setTelephone] = useState<string | null>(null);
  const [erreur, setErreur] = useState(false);
  return (
    <article className="flex flex-col gap-2 rounded-lg bg-surface p-4">
      <p className="flex items-center gap-2 text-sm text-gris">
        {!info.lueLe && <span className="rounded-full bg-rouge px-2 py-0.5 text-xs font-bold text-surface">{t.nouvelle}</span>}
        {remplir(t.recueLe, { quand: `${dateCourte(info.recueLe, lang)}, ${heure(info.recueLe, lang)}` })}
      </p>
      {info.texte && <p className="whitespace-pre-line text-lg">{info.texte}</p>}
      {info.audio && <audio controls preload="none" src={info.audio} className="w-full" />}
      {info.lieu && (
        <p className="flex items-start gap-2 font-bold">
          <MapPin aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-rouge" strokeWidth={2.2} />
          {remplir(t.lieu, { lieu: info.lieu })}
        </p>
      )}
      {!info.rappel ? (
        <p className="text-sm text-gris">{t.anonyme}</p>
      ) : telephone ? (
        <a
          href={`tel:${telephone}`}
          className="inline-flex min-h-tap items-center gap-2 self-start rounded-sm bg-vert-teinte px-4 font-bold text-vert-fonce no-underline"
        >
          <Phone aria-hidden="true" className="size-5 shrink-0" strokeWidth={2.4} />
          {remplir(t.appeler, { telephone: telephoneLisible(telephone) })}
        </a>
      ) : (
        <Bouton
          icone={Phone}
          variante="secondaire"
          onClick={async () => {
            const r = await (await compte()).telephoneTemoin(info.id);
            if (r.ok) setTelephone(r.valeur.startsWith("+") ? r.valeur : `+${r.valeur}`);
            else setErreur(true);
          }}
        >
          {t.voirNumero}
        </Bouton>
      )}
      {erreur && <MessageErreur id={`erreur-${info.id}`}>{t.erreur}</MessageErreur>}
      <SignalerMessage info={info} t={t} />
    </article>
  );
}

/** La famille signale un message (demande d'argent, menace) à la modération. */
function SignalerMessage({ info, t }: { info: InformationRecue; t: T }) {
  const [ouvert, setOuvert] = useState(false);
  const [etat, setEtat] = useState<"envoi" | "fait" | "erreur" | null>(null);
  if (etat === "fait")
    return (
      <p role="status" className="flex items-center gap-2 text-sm font-bold text-vert-fonce">
        <Flag aria-hidden="true" className="size-4 shrink-0" />
        {t.signalerFait}
      </p>
    );
  if (!ouvert)
    return (
      <button
        type="button"
        onClick={() => setOuvert(true)}
        className="inline-flex min-h-tap items-center gap-2 self-start text-sm font-bold text-rouge-fonce underline"
      >
        <Flag aria-hidden="true" className="size-4 shrink-0" />
        {t.signalerMessage}
      </button>
    );
  const motifs = Object.entries(t.signalerMotifs) as [keyof typeof t.signalerMotifs, string][];
  return (
    <div className="flex flex-col gap-2 border-t border-trait pt-3">
      <p className="font-bold">{t.signalerQuestion}</p>
      {motifs.map(([motif, libelle]) => (
        <Bouton
          key={motif}
          variante="secondaire"
          disabled={etat === "envoi"}
          onClick={async () => {
            setEtat("envoi");
            const r = await (await compte()).signalerInformation(info.id, motif);
            setEtat(r.ok ? "fait" : "erreur");
          }}
        >
          {libelle}
        </Bouton>
      ))}
      <Bouton variante="discret" onClick={() => (setOuvert(false), setEtat(null))}>
        {t.annuler}
      </Bouton>
      {etat === "erreur" && <MessageErreur id={`erreur-signal-${info.id}`}>{t.erreur}</MessageErreur>}
    </div>
  );
}

/** Bloc d'action : titre, aide, contenu. */
function Bloc({ titre, aide, children }: { titre: string; aide: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-3 rounded-lg bg-surface p-4">
      <h3 className="text-lg font-bold">{titre}</h3>
      <p className="text-encre-douce">{aide}</p>
      {children}
    </div>
  );
}

function AjoutPhoto({ avis, textes, onFait }: { avis: MonAvis; textes: Textes; onFait: () => Promise<void> }) {
  const { t, td } = textes;
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<ErreurEnvoi | null>(null);
  return (
    <Bloc titre={t.photoTitre} aide={t.photoAide}>
      <ChampPhoto t={td.photo} photo={photo} onPhoto={(p) => (setPhoto(p), setErreur(null))} />
      {photo && (
        <Bouton
          icone={envoi ? LoaderCircle : ImagePlus}
          disabled={envoi}
          onClick={async () => {
            setEnvoi(true);
            const r = await (await compte()).ajouterPhoto(avis.id, photo);
            setEnvoi(false);
            if (!r.ok) return setErreur(r.erreur);
            await onFait();
          }}
        >
          {envoi ? t.photoEnvoi : t.photoEnvoyer}
        </Bouton>
      )}
      {erreur && <MessageErreur id="erreur-photo-ajout">{erreur === "reseau" ? t.reseau : t.erreur}</MessageErreur>}
    </Bloc>
  );
}

function Verification({ avis, textes, onFait }: { avis: MonAvis; textes: Textes; onFait: () => Promise<void> }) {
  const { t } = textes;
  const [liste, setListe] = useState<Commissariat[] | null>(null);
  const [choix, setChoix] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<ErreurEnvoi | null>(null);

  if (avis.confiance === "verifie_police")
    return (
      <p className="flex items-center gap-2 rounded-lg bg-surface p-4 font-bold">
        <ShieldCheck aria-hidden="true" className="size-5 shrink-0" />
        {textes.confiance.verifie_police}
      </p>
    );
  if (avis.confiance === "verification_demandee")
    return (
      <p className="flex items-center gap-2 rounded-lg bg-surface p-4 font-bold">
        <ShieldCheck aria-hidden="true" className="size-5 shrink-0" />
        {textes.confiance.verification_demandee}
      </p>
    );

  return (
    <Bloc titre={t.verifTitre} aide={t.verifAide}>
      {!liste ? (
        <Bouton
          icone={ShieldCheck}
          variante="secondaire"
          onClick={async () => {
            const r = await (await compte()).commissariats();
            if (r.ok) setListe(r.valeur);
            else setErreur(r.erreur);
          }}
        >
          {t.verifChoisir}
        </Bouton>
      ) : liste.length === 0 ? (
        <p className="rounded-md bg-fond p-3">{t.verifAucun}</p>
      ) : (
        <>
          <div role="radiogroup" aria-label={t.verifChoisir} className="flex flex-col gap-2">
            {liste.map((c) => (
              <Bouton key={c.id} variante="choix" role="radio" aria-checked={choix === c.id} onClick={() => setChoix(c.id)}>
                <span className="flex flex-col">
                  <span>{c.nom}</span>
                  <span className="text-sm font-normal text-gris">{c.commune}</span>
                </span>
              </Bouton>
            ))}
          </div>
          {choix && (
            <Bouton
              icone={envoi ? LoaderCircle : ShieldCheck}
              disabled={envoi}
              onClick={async () => {
                setEnvoi(true);
                const r = await (await compte()).demanderVerification(avis.id, choix);
                setEnvoi(false);
                if (!r.ok) return setErreur(r.erreur);
                await onFait();
              }}
            >
              {t.verifEnvoyer}
            </Bouton>
          )}
        </>
      )}
      {erreur && <MessageErreur id="erreur-verif">{erreur === "reseau" ? t.reseau : t.erreur}</MessageErreur>}
    </Bloc>
  );
}

function Retrouve({ avis, t, onFait }: { avis: MonAvis; t: T; onFait: () => Promise<void> }) {
  const [confirmer, setConfirmer] = useState(false);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<ErreurEnvoi | null>(null);
  return (
    <div className="flex flex-col gap-3 rounded-lg bg-vert-teinte p-4 text-vert-fonce">
      <h3 className="text-lg font-bold">{t.retrouveTitre}</h3>
      <p>{t.retrouveAide}</p>
      {!confirmer ? (
        <Bouton icone={HeartHandshake} variante="secondaire" onClick={() => setConfirmer(true)}>
          {t.retrouveBouton}
        </Bouton>
      ) : (
        <>
          <button
            type="button"
            disabled={envoi}
            onClick={async () => {
              setEnvoi(true);
              const r = await (await compte()).marquerRetrouve(avis.id);
              setEnvoi(false);
              if (!r.ok) return setErreur(r.erreur);
              await onFait();
            }}
            className="inline-flex min-h-tap w-full items-center gap-3 rounded-md bg-vert px-5 py-3 text-lg font-bold text-surface disabled:opacity-60"
          >
            {envoi ? <LoaderCircle aria-hidden="true" className="size-6 animate-spin" /> : <HeartHandshake aria-hidden="true" className="size-6" />}
            {t.retrouveConfirmer}
          </button>
          <Bouton variante="discret" onClick={() => setConfirmer(false)}>
            {t.annuler}
          </Bouton>
        </>
      )}
      {erreur && <MessageErreur id="erreur-retrouve">{erreur === "reseau" ? t.reseau : t.erreur}</MessageErreur>}
    </div>
  );
}
