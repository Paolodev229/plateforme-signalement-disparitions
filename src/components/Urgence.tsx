import { Phone } from "lucide-react";
import type { Dictionary } from "@/i18n/get-dictionary";
import { format } from "@/i18n/get-dictionary";

/** Numéros d'urgence : Police sur chaque fiche, Brigade des mineurs en plus pour un mineur. */
export function Urgence({
  t,
  police,
  brigadeMineurs,
  recherche,
}: {
  t: Dictionary;
  police: string;
  brigadeMineurs: string | null;
  recherche: boolean;
}) {
  return (
    <section aria-labelledby="urgence" className="flex flex-col gap-3 rounded-md bg-surface p-4">
      <div className="flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-sm bg-rouge-teinte">
          <Phone aria-hidden="true" className="size-5 text-rouge" strokeWidth={2.2} />
        </span>
        <div>
          <h2 id="urgence" className="font-texte text-base font-bold tracking-normal">
            {recherche ? t.urgence.titre : t.urgence.titreGeneral}
          </h2>
          {recherche && <p className="text-sm text-gris">{t.urgence.texte}</p>}
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <AppelUrgence numero={police} libelle={format(t.urgence.police, { numero: police })} />
        {brigadeMineurs && (
          <AppelUrgence numero={brigadeMineurs} libelle={format(t.urgence.brigadeMineurs, { numero: brigadeMineurs })} />
        )}
      </div>
    </section>
  );
}

function AppelUrgence({ numero, libelle }: { numero: string; libelle: string }) {
  return (
    <a
      href={`tel:${numero}`}
      className="inline-flex min-h-tap items-center justify-center gap-2.5 rounded-md border-2 border-encre bg-surface px-4 py-2 font-bold no-underline hover:bg-fond"
    >
      <Phone aria-hidden="true" className="size-5 shrink-0" strokeWidth={2.25} />
      <span>{libelle}</span>
    </a>
  );
}
