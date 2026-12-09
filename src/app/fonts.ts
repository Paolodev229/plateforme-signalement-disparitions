import localFont from "next/font/local";

// Polices hébergées avec l'application (aucune requête vers un service tiers).
// Sous-ensemble « latin » : couvre le français. Le fon et le yoruba demanderont
// des caractères supplémentaires (ɛ, ɔ, ẹ, ọ, ṣ…) : à ajouter avec ces langues.

export const atkinson = localFont({
  src: [
    { path: "./fonts/atkinson-hyperlegible-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "./fonts/atkinson-hyperlegible-latin-700-normal.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-atkinson",
  display: "swap",
  fallback: ["system-ui", "Arial", "sans-serif"],
});

export const spaceGrotesk = localFont({
  src: "./fonts/space-grotesk-latin-wght-normal.woff2",
  weight: "300 700",
  variable: "--font-space-grotesk",
  display: "swap",
  fallback: ["system-ui", "Arial", "sans-serif"],
});
