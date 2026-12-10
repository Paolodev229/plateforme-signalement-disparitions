import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Entete } from "@/components/Entete";
import { Commissariat } from "@/components/interne/Commissariat";
import { isActiveLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import { numerosUrgence } from "@/lib/parametres";

export async function generateMetadata({ params }: PageProps<"/[lang]/commissariat">): Promise<Metadata> {
  const { lang } = await params;
  if (!isActiveLocale(lang)) return {};
  const t = await getDictionary(lang);
  return { title: t.commissariat.titrePage, robots: { index: false, follow: false } };
}

/** Espace commissariat : vérification des avis qui le sollicitent. Droits vérifiés par la base. */
export default async function Page({ params }: PageProps<"/[lang]/commissariat">) {
  const { lang } = await params;
  if (!isActiveLocale(lang)) notFound();
  const [t, numeros] = await Promise.all([getDictionary(lang), numerosUrgence()]);
  return (
    <>
      <Entete t={t} />
      <main className="mx-auto max-w-3xl px-4 pt-4 pb-16">
        <Commissariat
          textes={{ t: t.interne, td: t.declaration, statuts: t.statut, confiance: t.confiance, personne: t.personne }}
          t={t.commissariat}
          lang={lang}
          numeroPolice={numeros.police}
        />
      </main>
    </>
  );
}
