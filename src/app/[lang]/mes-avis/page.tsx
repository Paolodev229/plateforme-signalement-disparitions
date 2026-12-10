import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BarreNavigation } from "@/components/BarreNavigation";
import { Entete } from "@/components/Entete";
import { MesAvis } from "@/components/mes-avis/MesAvis";
import { isActiveLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import { numerosUrgence } from "@/lib/parametres";
import { urlSite } from "@/lib/site";

export async function generateMetadata({ params }: PageProps<"/[lang]/mes-avis">): Promise<Metadata> {
  const { lang } = await params;
  if (!isActiveLocale(lang)) return {};
  const t = await getDictionary(lang);
  return { title: t.mesAvis.titrePage, robots: { index: false } };
}

/**
 * « Mes avis » : espace du déclarant, après confirmation de son numéro.
 * Tout se passe dans le navigateur, avec la session Supabase de la personne :
 * les règles d'accès de la base ne lui montrent que ses propres avis.
 */
export default async function Page({ params }: PageProps<"/[lang]/mes-avis">) {
  const { lang } = await params;
  if (!isActiveLocale(lang)) notFound();
  const [t, numeros] = await Promise.all([getDictionary(lang), numerosUrgence()]);

  return (
    <>
      <Entete t={t} />
      <main className="mx-auto max-w-xl px-4 pt-4 pb-32">
        <MesAvis
          textes={{
            t: t.mesAvis,
            td: t.declaration,
            statuts: t.statut,
            confiance: t.confiance,
            personne: t.personne,
            partage: t.partage.recherche,
          }}
          lang={lang}
          numeroPolice={numeros.police}
          site={urlSite()}
        />
      </main>
      <BarreNavigation t={t} actuelle="mes-avis" />
    </>
  );
}
