import { notFound } from "next/navigation";
import { BientotDisponible } from "@/components/BientotDisponible";
import { isActiveLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";

// Formulaire de déclaration : construit à l'étape 5.
export default async function Page({ params }: PageProps<"/[lang]/signaler">) {
  const { lang } = await params;
  if (!isActiveLocale(lang)) notFound();
  const t = await getDictionary(lang);
  return <BientotDisponible t={t} retour="/" libelleRetour={t.actions.retourAccueil} />;
}
