import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Declaration } from "@/components/declaration/Declaration";
import { Entete } from "@/components/Entete";
import { isActiveLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import { listerCommunes } from "@/lib/communes";
import { numerosUrgence } from "@/lib/parametres";
import { urlSite } from "@/lib/site";

export async function generateMetadata({ params }: PageProps<"/[lang]/signaler">): Promise<Metadata> {
  const { lang } = await params;
  if (!isActiveLocale(lang)) return {};
  const t = await getDictionary(lang);
  return { title: t.declaration.titrePage };
}

/**
 * Déclaration d'une disparition, une question par écran.
 * Le JavaScript du formulaire (et, à la demande, celui de la photo et du micro)
 * n'est chargé que sur cette page.
 */
export default async function Page({ params }: PageProps<"/[lang]/signaler">) {
  const { lang } = await params;
  if (!isActiveLocale(lang)) notFound();
  const [t, communes, numeros] = await Promise.all([getDictionary(lang), listerCommunes(), numerosUrgence()]);

  return (
    <>
      <Entete t={t} />
      <main className="mx-auto max-w-xl px-4 pt-4 pb-10">
        <Declaration
          t={t.declaration}
          personne={t.personne}
          partage={t.partage.recherche}
          communes={communes}
          numeroPolice={numeros.police}
          site={urlSite()}
        />
      </main>
    </>
  );
}
