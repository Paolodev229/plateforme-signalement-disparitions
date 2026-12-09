import { Suspense } from "react";
import { notFound } from "next/navigation";
import { BientotDisponible } from "@/components/BientotDisponible";
import { isActiveLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";

// Page d'attente : construite à l'étape 7.
export default function Page({ params }: { params: Promise<{ lang: string; code: string }> }) {
  return (
    <Suspense fallback={null}>
      <Contenu params={params} />
    </Suspense>
  );
}

async function Contenu({ params }: { params: Promise<{ lang: string; code: string }> }) {
  const { lang, code } = await params;
  if (!isActiveLocale(lang)) notFound();
  const t = await getDictionary(lang);
  return <BientotDisponible t={t} retour={`/a/${encodeURIComponent(code)}`} libelleRetour={t.actions.retour} />;
}
