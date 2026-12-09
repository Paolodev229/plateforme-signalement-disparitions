// Génère les icônes PNG de l'application à partir de scripts/icone.svg.
// Usage : node scripts/generer-icones.mjs
import sharp from "sharp";
import { readFile } from "node:fs/promises";

const svg = await readFile(new URL("./icone.svg", import.meta.url));
const sorties = [
  ["public/icons/icon-192.png", 192],
  ["public/icons/icon-512.png", 512],
  ["src/app/icon.png", 48],
  ["src/app/apple-icon.png", 180],
];
for (const [fichier, taille] of sorties) {
  await sharp(svg).resize(taille, taille).png({ compressionLevel: 9, palette: true }).toFile(fichier);
  console.log(fichier, taille);
}
