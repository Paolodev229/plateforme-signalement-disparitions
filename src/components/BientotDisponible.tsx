import { ArrowLeft, Hammer } from "lucide-react";
import { ActionLink } from "./ActionLink";
import { Entete } from "./Entete";
import type { Dictionary } from "@/i18n/get-dictionary";

/** Page d'attente pour les parcours construits aux étapes suivantes. */
export function BientotDisponible({ t, retour, libelleRetour }: { t: Dictionary; retour: string; libelleRetour: string }) {
  return (
    <>
      <Entete t={t} />
      <main className="mx-auto flex max-w-xl flex-col gap-4 px-4 py-8">
        <Hammer aria-hidden="true" className="size-10 text-encre-douce" />
        <h1 className="text-3xl">{t.bientot.titre}</h1>
        <p className="text-lg">{t.bientot.texte}</p>
        <ActionLink href={retour} icon={ArrowLeft} variant="secondaire">
          {libelleRetour}
        </ActionLink>
      </main>
    </>
  );
}
