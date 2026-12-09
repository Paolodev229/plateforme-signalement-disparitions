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
    <section aria-labelledby="urgence" className="flex flex-col gap-2 border-2 border-encre bg-blanc p-4">
      <h2 id="urgence" className="text-xl">
        {recherche ? t.urgence.titre : t.urgence.titreGeneral}
      </h2>
      {recherche && <p>{t.urgence.texte}</p>}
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
      className="inline-flex min-h-tap items-center justify-center gap-3 rounded-md border-2 border-encre bg-blanc px-4 py-2 text-lg font-bold no-underline hover:bg-papier"
    >
      <Phone aria-hidden="true" className="size-6 shrink-0" strokeWidth={2.25} />
      <span>{libelle}</span>
    </a>
  );
}
