import { notFound } from "next/navigation";
import { BientotDisponible } from "@/components/BientotDisponible";
import { isActiveLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";

// Page d'attente : construite à l'étape 7.
export default async function Page({ params }: PageProps<"/[lang]/mes-avis">) {
  const { lang } = await params;
  if (!isActiveLocale(lang)) notFound();
  const t = await getDictionary(lang);
  return <BientotDisponible t={t} retour="/" libelleRetour={t.actions.retourAccueil} />;
}
