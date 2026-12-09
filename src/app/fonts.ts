import localFont from "next/font/local";

// Polices hébergées avec l'application (aucune requête vers un service tiers).
// - Sous-ensemble « latin » : français (é, è, ç, œ…), préchargé.
// - Sous-ensemble « latin étendu » : lettres yoruba et autres (ẹ, ọ, ṣ, ɛ, ɔ…), téléchargé
//   par le navigateur seulement si la page en contient (unicode-range), jamais préchargé.
// Le nom de variable de la famille principale ne contient pas de police de secours :
// le navigateur passe ainsi par la famille « étendue » avant les polices du système.

// unicode-range du latin étendu (doit être écrit en toutes lettres : le chargeur de polices
// ne lit que des valeurs littérales).
export const atkinson = localFont({
  src: [
    { path: "./fonts/atkinson-hyperlegible-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "./fonts/atkinson-hyperlegible-latin-700-normal.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-atkinson",
  display: "swap",
  adjustFontFallback: false,
  fallback: [],
});

export const atkinsonEtendu = localFont({
  src: [
    { path: "./fonts/atkinson-hyperlegible-latin-ext-400-normal.woff2", weight: "400", style: "normal" },
    { path: "./fonts/atkinson-hyperlegible-latin-ext-700-normal.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-atkinson-etendu",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  fallback: [],
  declarations: [{ prop: "unicode-range", value: "U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF" }],
});

// Titres : Bricolage Grotesque, une seule graisse (800) pour tenir le budget de poids.
export const bricolage = localFont({
  src: "./fonts/bricolage-grotesque-latin-800-normal.woff2",
  weight: "800",
  variable: "--font-bricolage",
  display: "swap",
  adjustFontFallback: false,
  fallback: [],
});

export const bricolageEtendu = localFont({
  src: "./fonts/bricolage-grotesque-latin-ext-800-normal.woff2",
  weight: "800",
  variable: "--font-bricolage-etendu",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  fallback: [],
  declarations: [{ prop: "unicode-range", value: "U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF" }],
});

/** Classes à poser sur <html> pour rendre toutes les polices disponibles. */
export const classesPolices = [atkinson, atkinsonEtendu, bricolage, bricolageEtendu].map((p) => p.variable).join(" ");
