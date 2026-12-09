import { ArrowLeft } from "lucide-react";
import { ActionLink } from "@/components/ActionLink";
import { Entete } from "@/components/Entete";
import { DEFAULT_LOCALE } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";

// La page « introuvable » ne reçoit pas la langue : français pour l'instant.
export default async function Introuvable() {
  const t = await getDictionary(DEFAULT_LOCALE);
  return (
    <>
      <Entete t={t} />
      <main className="mx-auto flex max-w-xl flex-col gap-4 px-4 py-8">
        <h1 className="text-3xl">{t.introuvable.titre}</h1>
        <p className="text-lg">{t.introuvable.texte}</p>
        <ActionLink href="/" icon={ArrowLeft} variant="secondaire">
          {t.actions.tousLesAvis}
        </ActionLink>
      </main>
    </>
  );
}
