import type { NextConfig } from "next";

// En-têtes de sécurité (audit du 11 décembre 2026, M1).
const SUPABASE = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const TURNSTILE = "https://challenges.cloudflare.com";
// Politique de contenu complète, d'abord en « report-only » : le navigateur signale
// ce qu'il aurait bloqué sans rien casser. À rendre bloquante une fois vérifiée.
const CSP_OBSERVEE = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' ${TURNSTILE}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: ${SUPABASE}`,
  `media-src 'self' blob: ${SUPABASE}`,
  `connect-src 'self' ${SUPABASE} ${SUPABASE.replace(/^https/, "wss")}`,
  `frame-src ${TURNSTILE}`,
  "font-src 'self'",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
].join("; ");
const SECURITE = [
  // Bloquant dès maintenant, sans risque : pas d'affichage dans une iframe, pas de plugin.
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'" },
  { key: "Content-Security-Policy-Report-Only", value: CSP_OBSERVEE },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(self), microphone=(self), geolocation=(), payment=(), usb=()" },
];

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  experimental: {
    // Page 404 globale (src/app/global-not-found.tsx) : la mise en page racine est sous [lang].
    globalNotFound: true,
  },
  partialPrefetching: true,
  // Polices lues par l'image d'aperçu (src/og/affiche.tsx) : à embarquer dans la fonction.
  outputFileTracingIncludes: { "/apercu/*": ["./src/og/polices/*.woff"] },
  async headers() {
    const entetes = [...SECURITE];
    // Hors production, en-tête noindex sur toutes les réponses (pages, images, API).
    if (process.env.SITE_INDEXABLE !== "true") entetes.push({ key: "X-Robots-Tag", value: "noindex, nofollow" });
    return [{ source: "/:chemin*", headers: entetes }];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
