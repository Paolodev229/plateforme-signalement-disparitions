"use client";

import {
  useEffect,
  useMemo,
  useRef,
  type ComponentProps,
  type FormEvent,
  type ReactNode,
} from "react";
import { ArrowLeft, ArrowRight, type LucideIcon } from "lucide-react";

type Variante = "principal" | "secondaire" | "choix" | "discret";

const STYLES: Record<Variante, string> = {
  principal:
    "justify-center bg-alerte text-blanc hover:bg-alerte-fonce active:bg-alerte-fonce",
  secondaire:
    "justify-center border-2 border-encre bg-blanc text-encre hover:bg-papier",
  // Grande réponse à toucher (une option parmi plusieurs).
  choix:
    "justify-start border-2 border-encre bg-blanc text-left text-encre hover:bg-papier aria-pressed:border-alerte aria-pressed:bg-alerte-pale",
  discret: "justify-center text-encre underline underline-offset-4",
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
      className={`inline-flex min-h-tap w-full items-center gap-3 rounded-md px-5 py-3 text-lg font-bold disabled:opacity-60 ${STYLES[variante]} ${className}`}
    >
      {Icone && (
        <Icone
          aria-hidden="true"
          className="size-6 shrink-0"
          strokeWidth={2.25}
        />
      )}
      <span>{children}</span>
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
      className="border-l-4 border-alerte bg-alerte-pale px-3 py-2 font-bold text-alerte-fonce"
    >
      {children}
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
  progression,
  libelleRetour,
  onRetour,
  onSuivant,
  libelleSuivant,
  iconeSuivant = ArrowRight,
  erreur,
  focusTitre = true,
  children,
}: {
  question: string;
  /** Si la question est l'étiquette d'un champ unique. */
  idChamp?: string;
  aide?: ReactNode;
  progression?: string;
  libelleRetour?: string;
  onRetour?: () => void;
  /** Absent : pas de bouton « Continuer » (les réponses font avancer). */
  onSuivant?: () => void;
  libelleSuivant?: string;
  iconeSuivant?: LucideIcon;
  erreur?: string | null;
  focusTitre?: boolean;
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
        <div className="flex min-h-tap items-center justify-between gap-3">
          {onRetour ? (
            <button
              type="button"
              onClick={onRetour}
              className="inline-flex min-h-tap items-center gap-2 pr-3 font-bold"
            >
              <ArrowLeft
                aria-hidden="true"
                className="size-6"
                strokeWidth={2.25}
              />
              <span>{libelleRetour}</span>
            </button>
          ) : (
            <span />
          )}
          {progression && (
            <span className="text-encre-douce">{progression}</span>
          )}
        </div>
      )}

      <h1
        ref={titre}
        tabIndex={-1}
        className="text-2xl leading-tight outline-none sm:text-3xl"
      >
        {idChamp ? <label htmlFor={idChamp}>{question}</label> : question}
      </h1>
      {aide && <div className="text-lg text-encre-douce">{aide}</div>}

      {children}

      {erreur && <MessageErreur id="erreur">{erreur}</MessageErreur>}

      {onSuivant && (
        <Bouton type="submit" icone={iconeSuivant}>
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
  "min-h-tap w-full rounded-md border-2 border-encre bg-blanc px-4 py-3 text-lg aria-invalid:border-alerte";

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
