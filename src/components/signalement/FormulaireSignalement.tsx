"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check } from "lucide-react";
import type { Dictionary } from "@/i18n/get-dictionary";
import type { ErreurEnvoi } from "@/lib/client/publication";
import { EcranCode, EcranIdentifiant, type Commun } from "@/components/declaration/Connexion";
import { textesConnexion, useConnexion } from "@/components/declaration/connexion-etat";
import { Bouton, Ecran, champTexte, remplir } from "@/components/declaration/ui";
import { SignatureDrapeau } from "@/components/SignatureDrapeau";

const ORDRE = ["motif", "commentaire", "telephone", "code", "fin"] as const;
type Etape = (typeof ORDRE)[number];
const MOTIFS = ["faux_avis", "demande_argent", "harcelement", "autre"] as const;
type Motif = (typeof MOTIFS)[number];

/** Signaler un avis à l'équipe de modération : motif, explication facultative, numéro confirmé. */
export function FormulaireSignalement({
  t,
  td,
  avis,
  numeroPolice,
}: {
  t: Dictionary["signalement"];
  td: Dictionary["declaration"];
  avis: { id: string; code: string };
  numeroPolice: string;
}) {
  const [etape, setEtape] = useState<Etape>("motif");
  const [motif, setMotif] = useState<Motif | null>(null);
  const [commentaire, setCommentaire] = useState("");
  const [statut, setStatut] = useState<"verification" | "publication" | null>(null);
  const connexion = useConnexion();

  const total = ORDRE.length - 1;
  const n = ORDRE.indexOf(etape) + 1;
  const commun: Commun = {
    progression: { n, total, libelle: remplir(td.progression, { n, total }) },
    surtitre: remplir(t.surtitre, { code: avis.code }),
    libelleRetour: td.retour,
    onRetour: () => setEtape(ORDRE[Math.max(0, ORDRE.indexOf(etape) - 1)]),
    libelleSuivant: td.continuer,
  };
  const tc = textesConnexion(td, {
    aide: t.telephoneAide,
    valider: t.envoyer,
    envoi: t.envoi,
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
      setStatut("publication");
      const { signalerAvis } = await import("@/lib/client/compte");
      const r = await signalerAvis(avis.id, motif!, commentaire);
      // Déjà signalé : le signalement est bien entre les mains de la modération.
      if (!r.ok && r.erreur !== "dejaSignale") return r.erreur;
      setEtape("fin");
      return null;
    } finally {
      setStatut(null);
    }
  }

  switch (etape) {
    case "motif":
      return (
        <Ecran
          question={t.motif.question}
          aide={t.motif.aide}
          {...commun}
          onRetour={undefined}
          libelleRetour={undefined}
        >
          <div className="flex flex-col gap-3">
            {MOTIFS.map((m) => (
              <Bouton key={m} variante="choix" aria-pressed={motif === m} onClick={() => (setMotif(m), setEtape("commentaire"))}>
                {t.motif[m]}
              </Bouton>
            ))}
          </div>
          <Link href={`/a/${avis.code}`} className="inline-flex min-h-tap items-center gap-2 font-bold">
            <ArrowLeft aria-hidden="true" className="size-5" strokeWidth={2.4} />
            {t.retourAvis}
          </Link>
        </Ecran>
      );

    case "commentaire":
      return (
        <Ecran
          question={t.commentaire.question}
          idChamp="commentaire"
          aide={t.commentaire.aide}
          {...commun}
          onSuivant={() => setEtape("telephone")}
        >
          <textarea
            id="commentaire"
            rows={4}
            maxLength={1000}
            placeholder={t.commentaire.placeholder}
            value={commentaire}
            onChange={(e) => setCommentaire(e.target.value)}
            className={`${champTexte} min-h-28`}
          />
          {!commentaire.trim() && (
            <Bouton variante="discret" onClick={() => setEtape("telephone")}>
              {t.commentaire.passer}
            </Bouton>
          )}
        </Ecran>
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
            if (!e) setEtape("code");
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
          onAutreNumero={() => setEtape("telephone")}
        />
      );

    case "fin":
      return (
        <div className="flex flex-col gap-5 pt-4">
          <SignatureDrapeau />
          <span className="flex size-16 items-center justify-center rounded-md bg-vert">
            <Check aria-hidden="true" className="size-9 text-surface" strokeWidth={3} />
          </span>
          <h1 className="text-3xl">{t.finTitre}</h1>
          <p className="text-lg">{t.finTexte}</p>
          <Link
            href={`/a/${avis.code}`}
            className="inline-flex min-h-bouton w-full items-center justify-center gap-2.5 rounded-md bg-encre px-5 text-lg font-bold text-surface no-underline"
          >
            <ArrowLeft aria-hidden="true" className="size-6" strokeWidth={2.25} />
            {t.retourAvis}
          </Link>
        </div>
      );
  }
}
