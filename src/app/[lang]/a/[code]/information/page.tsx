import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Entete } from "@/components/Entete";
import { FormulaireInformation } from "@/components/temoin/FormulaireInformation";
import { isActiveLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import { avisParCode, normaliserCode } from "@/lib/avis";
import { numerosUrgence } from "@/lib/parametres";

export async function generateMetadata({ params }: PageProps<"/[lang]/a/[code]/information">): Promise<Metadata> {
  const { lang } = await params;
  if (!isActiveLocale(lang)) return {};
  const t = await getDictionary(lang);
  return { title: t.temoin.titrePage, robots: { index: false } };
}

/** « J'ai une information » : un témoin écrit à la famille, par la plateforme. */
export default function Page({ params }: PageProps<"/[lang]/a/[code]/information">) {
  return (
    <Suspense fallback={null}>
      <Contenu params={params} />
    </Suspense>
  );
}

async function Contenu({ params }: { params: PageProps<"/[lang]/a/[code]/information">["params"] }) {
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
        {avis.statut === "recherche" ? (
          <FormulaireInformation
            t={t.temoin}
            td={t.declaration}
            avertissement={t.avertissement}
            avis={{ id: avis.id!, code: avis.code!, prenom: avis.nom_affiche!.trim().split(/\s+/)[0] }}
            numeroPolice={numeros.police}
          />
        ) : (
          <div className="flex flex-col gap-5 pt-4">
            <p className="text-lg">{t.temoin.plusEnRecherche}</p>
            <Link href={`/a/${avis.code}`} className="inline-flex min-h-tap items-center gap-2 font-bold">
              <ArrowLeft aria-hidden="true" className="size-5" strokeWidth={2.4} />
              {t.temoin.retourAvis}
            </Link>
          </div>
        )}
      </main>
    </>
  );
}
