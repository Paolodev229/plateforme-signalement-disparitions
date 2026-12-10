// Prépare les photos des avis de démonstration (portraits générés par IA :
// personnes qui n'existent pas).
// Usage : node scripts/photos-demo.mjs   (originaux dans demo-photos/, non commités)
//
// Pour chaque portrait, écrit dans supabase/demo/ :
//   <nom>.jpg       480 px, pour l'image d'aperçu WhatsApp (qui ne lit pas le WebP)
//   <nom>-480.webp  480 px, pour la fiche
//   <nom>-240.webp  240 px, pour les cartes de l'accueil
// Chaque fichier pèse moins de 40 Ko. Envoi ensuite avec « npm run db:seed-photo ».
// sharp est fourni par Next.js (dépendance de développement suffisante ici).
import { readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const SOURCE = "demo-photos";
const CIBLE = "supabase/demo";
const POIDS_MAX = 40 * 1024;

async function encoder(fichier, largeur, format) {
  for (const qualite of [78, 70, 62, 55, 48, 40]) {
    const image = sharp(fichier).rotate().resize({ width: largeur, withoutEnlargement: true });
    const tampon =
      format === "webp"
        ? await image.webp({ quality: qualite, effort: 6 }).toBuffer()
        : await image.jpeg({ quality: qualite, mozjpeg: true, progressive: true }).toBuffer();
    if (tampon.length <= POIDS_MAX) return { tampon, qualite };
  }
  throw new Error(`${fichier} : impossible de descendre sous 40 Ko en ${format} ${largeur} px`);
}

for (const nom of (await readdir(SOURCE)).filter((f) => /^fictif-.+\.jpe?g$/i.test(f)).sort()) {
  const base = nom.replace(/\.jpe?g$/i, "");
  const source = path.join(SOURCE, nom);
  const sorties = [
    [`${base}.jpg`, 480, "jpeg"],
    [`${base}-480.webp`, 480, "webp"],
    [`${base}-240.webp`, 240, "webp"],
  ];
  const lignes = [];
  for (const [fichier, largeur, format] of sorties) {
    const { tampon, qualite } = await encoder(source, largeur, format);
    await writeFile(path.join(CIBLE, fichier), tampon);
    lignes.push(`${fichier} ${(tampon.length / 1024).toFixed(1)} Ko (q${qualite})`);
  }
  console.log(lignes.join("  ·  "));
}
