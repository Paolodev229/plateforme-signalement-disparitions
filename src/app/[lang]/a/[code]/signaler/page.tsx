import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { Entete } from "@/components/Entete";
import { FormulaireSignalement } from "@/components/signalement/FormulaireSignalement";
import { isActiveLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import { avisParCode, normaliserCode } from "@/lib/avis";
import { numerosUrgence } from "@/lib/parametres";

export async function generateMetadata({ params }: PageProps<"/[lang]/a/[code]/signaler">): Promise<Metadata> {
  const { lang } = await params;
  if (!isActiveLocale(lang)) return {};
  const t = await getDictionary(lang);
  return { title: t.signalement.titrePage, robots: { index: false } };
}

/** « Signaler cet avis » : faux avis, demande d'argent, harcèlement… vers la modération. */
export default function Page({ params }: PageProps<"/[lang]/a/[code]/signaler">) {
  return (
    <Suspense fallback={null}>
      <Contenu params={params} />
    </Suspense>
  );
}

async function Contenu({ params }: { params: PageProps<"/[lang]/a/[code]/signaler">["params"] }) {
  const { lang, code } = await params;
  if (!isActiveLocale(lang)) notFound();
  const ref = normaliserCode(code);
  if (!ref) notFound();
  const [t, avis, numeros] = await Promise.all([getDictionary(lang), avisParCode(ref), numerosUrgence()]);
  if (!avis) notFound();

  return (
    <>
      <Entete t={t} />
      <main className="mx-auto max-w-xl px-4 pt-4 pb-10">
        <FormulaireSignalement
          t={t.signalement}
          td={t.declaration}
          avis={{ id: avis.id!, code: avis.code! }}
          numeroPolice={numeros.police}
        />
      </main>
    </>
  );
}
