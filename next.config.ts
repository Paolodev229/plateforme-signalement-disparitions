import type { NextConfig } from "next";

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
  // Hors production, en-tête noindex sur toutes les réponses (pages, images, API).
  async headers() {
    if (process.env.SITE_INDEXABLE === "true") return [];
    return [{ source: "/:chemin*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] }];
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
