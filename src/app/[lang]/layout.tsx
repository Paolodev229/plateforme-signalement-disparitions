import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { preconnect } from "react-dom";
import { ACTIVE_LOCALES, HTML_LANG, OG_LOCALE, isActiveLocale } from "@/i18n/config";
import { SITE_INDEXABLE, urlSite } from "@/lib/site";
import { getDictionary } from "@/i18n/get-dictionary";
import { classesPolices } from "../fonts";
import "../globals.css";

export function generateStaticParams() {
  return ACTIVE_LOCALES.map((lang) => ({ lang }));
}

export async function generateMetadata({ params }: LayoutProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  if (!isActiveLocale(lang)) return {};
  const t = await getDictionary(lang);
  return {
    title: { default: t.app.nom, template: `%s · ${t.app.nom}` },
    description: t.app.description,
    applicationName: t.app.nom,
    // Adresse publique du site : les liens d'aperçu (og:image, og:url) doivent être absolus.
    metadataBase: new URL(urlSite()),
    // Site de test : jamais dans les moteurs de recherche (voir src/lib/site.ts).
    robots: SITE_INDEXABLE ? undefined : { index: false, follow: false },
    openGraph: { siteName: t.app.nom, locale: OG_LOCALE[lang], type: "website" },
    formatDetection: { telephone: false },
  };
}

export const viewport: Viewport = {
  themeColor: "#fff8f1",
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang } = await params;
  if (!isActiveLocale(lang)) notFound();
  // Photos servies par le stockage Supabase : ouvrir la connexion tôt fait gagner
  // plusieurs allers-retours en 3G avant l'affichage de la première photo.
  if (process.env.NEXT_PUBLIC_SUPABASE_URL) preconnect(process.env.NEXT_PUBLIC_SUPABASE_URL);

  return (
    <html lang={HTML_LANG[lang]} className={classesPolices}>
      <body>{children}</body>
    </html>
  );
}
