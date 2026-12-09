import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { ACTIVE_LOCALES, HTML_LANG, OG_LOCALE, isActiveLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import { atkinson, spaceGrotesk } from "../fonts";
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
    metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
    openGraph: { siteName: t.app.nom, locale: OG_LOCALE[lang], type: "website" },
    formatDetection: { telephone: false },
  };
}

export const viewport: Viewport = {
  themeColor: "#c2410c",
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang } = await params;
  if (!isActiveLocale(lang)) notFound();

  return (
    <html lang={HTML_LANG[lang]} className={`${atkinson.variable} ${spaceGrotesk.variable}`}>
      <body>{children}</body>
    </html>
  );
}
