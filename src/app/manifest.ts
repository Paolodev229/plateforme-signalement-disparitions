import type { MetadataRoute } from "next";
import fr from "@/i18n/messages/fr.json";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: fr.app.nom,
    short_name: fr.app.nomCourt,
    description: fr.app.description,
    lang: "fr",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f6f5f2",
    theme_color: "#c2410c",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
