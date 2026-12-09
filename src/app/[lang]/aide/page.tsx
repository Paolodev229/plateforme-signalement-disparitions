import { notFound } from "next/navigation";
import { BientotDisponible } from "@/components/BientotDisponible";
import { isActiveLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";

// Page d'attente : contenu d'aide à rédiger (étape 9).
export default async function Page({ params }: PageProps<"/[lang]/aide">) {
  const { lang } = await params;
  if (!isActiveLocale(lang)) notFound();
  const t = await getDictionary(lang);
  return <BientotDisponible t={t} retour="/" libelleRetour={t.actions.retourAccueil} />;
}
