"use client";

import {
  useEffect,
  useMemo,
  useRef,
  type ComponentProps,
  type FormEvent,
  type ReactNode,
} from "react";
import { ArrowLeft, ArrowRight, Check, CircleAlert, type LucideIcon } from "lucide-react";

type Variante = "principal" | "secondaire" | "choix" | "discret" | "vocal" | "blanc" | "voile";

const STYLES: Record<Variante, string> = {
  principal: "min-h-bouton justify-center bg-rouge text-surface hover:bg-rouge-fonce active:bg-rouge-fonce",
  secondaire: "justify-center border-2 border-trait bg-surface text-encre hover:border-encre",
  // Grande case à toucher (une réponse parmi plusieurs) : bordure encre et coche quand elle est choisie.
  choix:
    "group min-h-choix justify-between border-2 border-transparent bg-surface text-left text-encre hover:border-trait aria-pressed:border-encre",
  discret: "justify-center text-encre underline underline-offset-4",
  // « Répondre par un message vocal » : bordure pointillée.
  vocal: "justify-center border-2 border-dashed border-[#e3d6c6] text-base text-encre-douce hover:border-encre-douce",
  // Sur fond encre (écran de confirmation).
  blanc: "min-h-bouton justify-center bg-surface text-encre",
  voile: "justify-center bg-surface/12 text-base text-surface",
};

/** Bouton avec icône ET mot (règle du brief). */
export function Bouton({
  icone: Icone,
  children,
  variante = "principal",
  className = "",
  type = "button",
  ...props
}: Omit<ComponentProps<"button">, "children"> & {
  icone?: LucideIcon;
  variante?: Variante;
  children: ReactNode;
}) {
  return (
    <button
      type={type}
      {...props}
      className={`inline-flex min-h-tap w-full items-center gap-3 rounded-md px-5 py-3 text-lg leading-tight font-bold disabled:opacity-60 ${STYLES[variante]} ${className}`}
    >
      {Icone && <Icone aria-hidden="true" className="size-6 shrink-0" strokeWidth={2.25} />}
      <span className={variante === "choix" ? "flex-1" : undefined}>{children}</span>
      {variante === "choix" && (
        <span
          aria-hidden="true"
          className="hidden size-6 shrink-0 items-center justify-center rounded-full bg-encre group-aria-pressed:flex"
        >
          <Check className="size-3.5 text-surface" strokeWidth={3.5} />
        </span>
      )}
    </button>
  );
}

export function MessageErreur({
  id,
  children,
}: {
  id: string;
  children: ReactNode;
}) {
  return (
    <p
      id={id}
      role="alert"
      className="flex gap-2.5 rounded-md bg-rouge-teinte px-4 py-3 font-bold text-rouge-fonce"
    >
      <CircleAlert aria-hidden="true" className="mt-0.5 size-5 shrink-0" strokeWidth={2.4} />
      <span>{children}</span>
    </p>
  );
}

/**
 * Un écran = une question. Le titre reçoit le focus à l'arrivée (lecteurs d'écran),
 * sauf si un champ de saisie le prend (clavier ouvert directement).
 */
export function Ecran({
  question,
  idChamp,
  aide,
  surtitre,
  progression,
  libelleRetour,
  onRetour,
  onSuivant,
  libelleSuivant,
  iconeSuivant = ArrowRight,
  erreur,
  focusTitre = true,
  occupe = false,
  children,
}: {
  question: string;
  /** Si la question est l'étiquette d'un champ unique. */
  idChamp?: string;
  aide?: ReactNode;
  /** Prénom de la personne, rappelé en petit au-dessus de la question. */
  surtitre?: string;
  progression?: { n: number; total: number; libelle: string };
  libelleRetour?: string;
  onRetour?: () => void;
  /** Absent : pas de bouton « Continuer » (les réponses font avancer). */
  onSuivant?: () => void;
  libelleSuivant?: string;
  iconeSuivant?: LucideIcon;
  erreur?: string | null;
  focusTitre?: boolean;
  /** Envoi en cours : le bouton « Continuer » est désactivé. */
  occupe?: boolean;
  children?: ReactNode;
}) {
  const titre = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (focusTitre) titre.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  }, [question, focusTitre]);

  const soumettre = (e: FormEvent) => {
    e.preventDefault();
    onSuivant?.();
  };

  return (
    <form onSubmit={soumettre} noValidate className="flex flex-col gap-5">
      {(onRetour || progression) && (
        <div className="flex flex-col gap-3">
          <div className="flex min-h-tap items-center justify-between gap-3">
            {onRetour ? (
              <button type="button" onClick={onRetour} className="inline-flex min-h-tap items-center gap-2 rounded-full bg-surface pr-4 pl-3 font-bold">
                <ArrowLeft aria-hidden="true" className="size-5" strokeWidth={2.4} />
                <span>{libelleRetour}</span>
              </button>
            ) : (
              <span />
            )}
            {progression && <span className="text-sm font-bold text-gris">{progression.libelle}</span>}
          </div>
          {progression && (
            <div aria-hidden="true" className="flex gap-1">
              {Array.from({ length: progression.total }, (_, i) => (
                <span key={i} className={`h-1.5 flex-1 rounded-full ${i < progression.n ? "bg-rouge" : "bg-trait"}`} />
              ))}
            </div>
          )}
        </div>
      )}

      <div className="flex flex-col gap-2 pt-2">
        {surtitre && <p className="text-sm font-bold text-rouge">{surtitre}</p>}
        <h1 ref={titre} tabIndex={-1} className="text-3xl outline-none">
          {idChamp ? <label htmlFor={idChamp}>{question}</label> : question}
        </h1>
        {aide && <div className="text-gris">{aide}</div>}
      </div>

      {children}

      {erreur && <MessageErreur id="erreur">{erreur}</MessageErreur>}

      {onSuivant && (
        <Bouton type="submit" icone={iconeSuivant} disabled={occupe}>
          {libelleSuivant}
        </Bouton>
      )}
    </form>
  );
}

/** Adresse temporaire pour afficher une photo ou lire un son gardé dans le téléphone. */
export function useAdresseFichier(fichier: Blob | null) {
  const url = useMemo(
    () => (fichier ? URL.createObjectURL(fichier) : null),
    [fichier],
  );
  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url]);
  return url;
}

export const champTexte =
  "min-h-bouton w-full rounded-md border-2 border-trait bg-surface px-4 py-3 text-lg placeholder:text-gris focus:border-encre aria-invalid:border-rouge";

/** « {n} ans » → « 4 ans ». */
export const remplir = (
  texte: string,
  valeurs: Record<string, string | number>,
) =>
  texte.replace(/\{(\w+)\}/g, (m, cle: string) =>
    cle in valeurs ? String(valeurs[cle]) : m,
  );

/** 152 000 octets → « 149 Ko ». */
export const poidsLisible = (octets: number) =>
  octets < 1024 * 1024
    ? `${Math.max(1, Math.round(octets / 1024))} Ko`
    : `${(octets / 1024 / 1024).toFixed(1).replace(".", ",")} Mo`;
