import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Entete } from "@/components/Entete";
import { Moderation } from "@/components/interne/Moderation";
import { isActiveLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import { numerosUrgence } from "@/lib/parametres";

export async function generateMetadata({ params }: PageProps<"/[lang]/moderation">): Promise<Metadata> {
  const { lang } = await params;
  if (!isActiveLocale(lang)) return {};
  const t = await getDictionary(lang);
  return { title: t.moderation.titrePage, robots: { index: false, follow: false } };
}

/** Espace de modération (modérateurs et admins). Les droits sont vérifiés par la base. */
export default async function Page({ params }: PageProps<"/[lang]/moderation">) {
  const { lang } = await params;
  if (!isActiveLocale(lang)) notFound();
  const [t, numeros] = await Promise.all([getDictionary(lang), numerosUrgence()]);
  return (
    <>
      <Entete t={t} />
      <main className="mx-auto max-w-3xl px-4 pt-4 pb-16">
        <Moderation
          textes={{ t: t.interne, td: t.declaration, statuts: t.statut, confiance: t.confiance, personne: t.personne }}
          t={t.moderation}
          motifs={t.signalement.motif}
          lang={lang}
          numeroPolice={numeros.police}
        />
      </main>
    </>
  );
}
