"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { ExternalLink, FlaskConical, LoaderCircle, LogOut, MapPin, Phone, RefreshCw, UserRound } from "lucide-react";
import type { Dictionary } from "@/i18n/get-dictionary";
import type { Locale } from "@/i18n/config";
import type { AvisInterne, Role } from "@/lib/client/equipe";
import { telephoneLisible } from "@/lib/declaration";
import { dateCourte, heure } from "@/lib/format";
import { EcranCode, EcranIdentifiant, type Commun } from "@/components/declaration/Connexion";
import { textesConnexion, useConnexion } from "@/components/declaration/connexion-etat";
import { Bouton, MessageErreur, remplir } from "@/components/declaration/ui";

export type TextesInterne = {
  t: Dictionary["interne"];
  td: Dictionary["declaration"];
  statuts: Dictionary["statut"];
  confiance: Dictionary["confiance"];
  personne: Dictionary["personne"];
};

/** Bibliothèque Supabase chargée seulement quand il le faut. */
export const equipe = () => import("@/lib/client/equipe");
const sessionPresente = () => /(^|; )sb-[^=]+-auth-token/.test(document.cookie);

export type Profil = {
  role: Role;
  commissariatId: string | null;
  commissariat: string | null;
  numero: string;
  deconnecter: () => void;
};

/**
 * Porte des espaces internes : connexion par SMS, puis contrôle du rôle.
 * L'écran n'est qu'un confort : la base refuse de toute façon les actions et
 * lectures non autorisées.
 */
export function Acces({
  textes,
  titreConnexion,
  titreConnexionEmail,
  roles,
  numeroPolice,
  children,
}: {
  textes: TextesInterne;
  titreConnexion: string;
  titreConnexionEmail: string;
  roles: Role[];
  numeroPolice: string;
  children: (p: Profil) => ReactNode;
}) {
  const { t, td } = textes;
  const [phase, setPhase] = useState<"chargement" | "telephone" | "code" | "refuse" | "bloque" | "ok">("chargement");
  const [profil, setProfil] = useState<Omit<Profil, "deconnecter"> | null>(null);
  const [statut, setStatut] = useState<"verification" | null>(null);
  const connexion = useConnexion();

  const ouvrir = async () => {
    const e = await equipe();
    const [p, numero] = await Promise.all([e.monProfil(), e.numeroConnecte()]);
    if (!p || !numero) return setPhase("telephone");
    if (p.banni) return setPhase("bloque");
    if (!roles.includes(p.role) || (p.role === "commissariat" && !p.commissariatId)) return setPhase("refuse");
    setProfil({ role: p.role, commissariatId: p.commissariatId, commissariat: p.commissariat, numero });
    setPhase("ok");
  };

  useEffect(() => {
    // Sans session, l'écran du numéro s'affiche sans télécharger Supabase.
    void (async () => {
      const session = sessionPresente() ? await equipe() : null;
      if (session) await ouvrir();
      else setPhase("telephone");
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- une seule fois, à l'ouverture
  }, []);

  const deconnecter = async () => {
    await (await equipe()).deconnecter();
    setProfil(null);
    setPhase("telephone");
  };

  const tc = textesConnexion(td, {
    aide: t.connexionAide,
    valider: t.ouvrir,
    envoi: t.verification,
    pret: t.ouvrir,
    reessayer: t.ouvrir,
    limiteJour: td.envoi.limiteJour,
    compteBloque: t.bloque,
  });
  const commun: Commun = { libelleRetour: td.retour, onRetour: () => setPhase("telephone"), libelleSuivant: td.continuer };

  if (phase === "chargement") return <Attente texte={t.chargement} />;
  if (phase === "telephone")
    return (
      <div className="mx-auto max-w-xl">
        <EcranIdentifiant
          question={titreConnexionEmail}
          aideEmail={t.connexionAideEmail}
          key="telephone"
          t={{ ...tc, telephone: { ...tc.telephone, question: titreConnexion } }}
          commun={{ ...commun, onRetour: undefined }}
          valeur={connexion.telephone}
          onValide={async (tel) => {
            const e = await connexion.demanderCode(tel);
            if (!e) setPhase("code");
            return e;
          }}
          erreurTexte={(e) => (e ? td.erreurs[e] : null)}
        />
      </div>
    );
  if (phase === "code")
    return (
      <div className="mx-auto max-w-xl">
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
              await ouvrir();
              return null;
            } finally {
              setStatut(null);
            }
          }}
          onRenvoyer={connexion.renvoyer}
          onAutreNumero={() => setPhase("telephone")}
        />
      </div>
    );
  if (phase === "refuse" || phase === "bloque")
    return (
      <div className="mx-auto flex max-w-xl flex-col gap-4 pt-4">
        <MessageErreur id="acces">{phase === "refuse" ? t.reserve : t.bloque}</MessageErreur>
        <Link href="/" className="font-bold">
          {t.accueil}
        </Link>
        <Bouton icone={LogOut} variante="discret" onClick={deconnecter}>
          {t.deconnecter}
        </Bouton>
      </div>
    );
  return profil ? <>{children({ ...profil, deconnecter })}</> : null;
}

export function Attente({ texte }: { texte: string }) {
  return (
    <p role="status" className="flex items-center gap-3 pt-6 text-lg font-bold">
      <LoaderCircle aria-hidden="true" className="size-6 animate-spin" />
      {texte}
    </p>
  );
}

/** En-tête d'un espace : titre, numéro connecté, actualiser, déconnexion. */
export function BarreEspace({
  titre,
  sousTitre,
  profil,
  t,
  onActualiser,
}: {
  titre: string;
  sousTitre?: string;
  profil: Profil;
  t: TextesInterne["t"];
  onActualiser: () => void;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div className="flex flex-col gap-1">
        <h1 className="text-3xl">{titre}</h1>
        {sousTitre && <p className="font-bold">{sousTitre}</p>}
        <p className="text-sm text-gris">
          {remplir(t.connecteAvec, {
            telephone: profil.numero.includes("@")
              ? profil.numero
              : telephoneLisible(profil.numero),
          })}
        </p>
      </div>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={onActualiser}
          className="inline-flex min-h-tap items-center gap-2 rounded-full bg-surface px-4 font-bold"
        >
          <RefreshCw aria-hidden="true" className="size-4" strokeWidth={2.4} />
          {t.actualiser}
        </button>
        <button
          type="button"
          onClick={profil.deconnecter}
          className="inline-flex min-h-tap items-center gap-2 rounded-full bg-surface px-4 font-bold"
        >
          <LogOut aria-hidden="true" className="size-4" strokeWidth={2.4} />
          {t.deconnecter}
        </button>
      </div>
    </div>
  );
}

/** Résumé d'un avis pour l'équipe : photo, identité, lieu, description, vocal. */
export function FicheInterne({
  avis,
  textes,
  lang,
  children,
}: {
  avis: AvisInterne;
  textes: TextesInterne;
  lang: Locale;
  children?: ReactNode;
}) {
  const { t } = textes;
  const g = (avis.sexe ?? "inconnu") as "feminin" | "masculin" | "inconnu";
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-start gap-3">
        {avis.photo ? (
          // eslint-disable-next-line @next/next/no-img-element -- photo déjà compressée
          <img src={avis.photo} alt="" className="aspect-[4/5] w-20 shrink-0 rounded-md bg-peche object-cover sm:w-32" />
        ) : (
          <span className="flex aspect-[4/5] w-20 shrink-0 items-center justify-center rounded-md bg-peche sm:w-32">
            <UserRound aria-hidden="true" className="size-10 text-peche-fonce" />
          </span>
        )}
        <div className="flex min-w-0 flex-col gap-1">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-gris">
            <span className="font-bold text-encre">{avis.code}</span>
            <span>{textes.statuts[avis.statut][g]}</span>
            {avis.fictif && (
              <span className="inline-flex items-center gap-1 rounded-full bg-jaune px-2 py-0.5 text-xs font-bold text-encre">
                <FlaskConical aria-hidden="true" className="size-3" />
                {t.fictif}
              </span>
            )}
          </p>
          <h3 className="text-xl leading-tight">
            {avis.nom_affiche}
            {avis.age != null && `, ${remplir(textes.personne.age, { age: avis.age })}`}
          </h3>
          <p className="text-sm text-encre-douce">{textes.confiance[avis.confiance]}</p>
        </div>
      </div>
      <p className="flex items-start gap-1.5">
        <MapPin aria-hidden="true" className="mt-1 size-4 shrink-0 text-rouge" strokeWidth={2.4} />
        <span>
          {remplir(t.lieu, { lieu: `${avis.lieu_texte}, ${avis.commune}` })}
          <br />
          <span className="text-sm text-gris">
            {remplir(t.disparuLe, {
              date: `${dateCourte(avis.disparu_le, lang)}, ${heure(avis.disparu_le, lang)}`,
            })}{" "}
            · {remplir(t.publieLe, { date: dateCourte(avis.created_at, lang) })}
          </span>
        </span>
      </p>
      <p className="whitespace-pre-line text-encre-douce">{avis.description || t.sansDescription}</p>
      {avis.audio && <audio controls preload="none" src={avis.audio} className="w-full max-w-sm" />}
      {avis.statut !== "retire" && (
        <Link href={`/a/${avis.code}`} target="_blank" className="inline-flex min-h-tap items-center gap-1.5 self-start font-bold">
          <ExternalLink aria-hidden="true" className="size-4" strokeWidth={2.4} />
          {t.voirAvis}
        </Link>
      )}
      {children}
    </div>
  );
}

/** Numéro du déclarant, affiché à la demande (consultation journalisée). */
export function NumeroDeclarant({ avisId, t }: { avisId: string; t: TextesInterne["t"] }) {
  const [telephone, setTelephone] = useState<string | null>(null);
  const [erreur, setErreur] = useState(false);
  if (telephone)
    return (
      <a
        href={`tel:${telephone}`}
        className="inline-flex min-h-tap items-center gap-2 self-start rounded-sm bg-vert-teinte px-4 font-bold text-vert-fonce no-underline"
      >
        <Phone aria-hidden="true" className="size-5 shrink-0" strokeWidth={2.4} />
        {remplir(t.appeler, { telephone: telephoneLisible(telephone) })}
      </a>
    );
  return (
    <div className="flex flex-col gap-1">
      <button
        type="button"
        onClick={async () => {
          const r = await (await equipe()).telephoneDeclarant(avisId);
          if (r.ok) setTelephone(r.valeur);
          else setErreur(true);
        }}
        className="inline-flex min-h-tap items-center gap-2 self-start rounded-sm border-2 border-trait bg-surface px-4 font-bold"
      >
        <Phone aria-hidden="true" className="size-5 shrink-0" strokeWidth={2.4} />
        {t.voirNumero}
      </button>
      <span className="text-sm text-gris">{t.consultationJournal}</span>
      {erreur && <MessageErreur id={`erreur-tel-${avisId}`}>{t.erreur}</MessageErreur>}
    </div>
  );
}
