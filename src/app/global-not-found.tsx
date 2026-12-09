import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import { ActionLink } from "@/components/ActionLink";
import { Entete } from "@/components/Entete";
import { DEFAULT_LOCALE, HTML_LANG } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import { atkinson, spaceGrotesk } from "./fonts";
import "./globals.css";

/**
 * Page 404 complète, rendue côté serveur, pour toute adresse sans page.
 * Le proxy y envoie aussi les avis retirés ou inconnus : tous les clients
 * (navigateurs, curl, robots WhatsApp et Facebook) reçoivent un vrai 404 avec ce texte,
 * même sans JavaScript.
 */
export async function generateMetadata(): Promise<Metadata> {
  const t = await getDictionary(DEFAULT_LOCALE);
  return { title: `${t.introuvable.titre} · ${t.app.nom}`, robots: { index: false, follow: false } };
}

export default async function GlobalNotFound() {
  const t = await getDictionary(DEFAULT_LOCALE);
  return (
    <html lang={HTML_LANG[DEFAULT_LOCALE]} className={`${atkinson.variable} ${spaceGrotesk.variable}`}>
      <body>
        <Entete t={t} />
        <main className="mx-auto flex max-w-xl flex-col gap-4 px-4 py-8">
          <h1 className="text-3xl">{t.introuvable.titre}</h1>
          <p className="text-lg">{t.introuvable.texte}</p>
          <ActionLink href="/" icon={ArrowLeft} variant="secondaire">
            {t.actions.tousLesAvis}
          </ActionLink>
        </main>
      </body>
    </html>
  );
}
