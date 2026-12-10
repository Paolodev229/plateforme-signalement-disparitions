/**
 * Compression de la photo dans le téléphone avant l'envoi (réseau 3G, forfaits limités) :
 * 1280 px au plus sur le grand côté, JPEG, viser moins de 300 Ko.
 * Au moment de publier, deux versions WebP réduites (480 px pour la fiche, 240 px
 * pour les cartes) sont préparées à partir de ce JPEG.
 * Chargé seulement quand la personne choisit une photo (import dynamique).
 */
const COTE_MAX = 1280;
const POIDS_CIBLE = 300 * 1024;
const QUALITES = [0.8, 0.7, 0.6, 0.5];

/**
 * Seuils réglés sur les portraits de démonstration (360 px) : photos nettes 110 à 155
 * de luminosité et 318 à 2 751 de variance ; légèrement floues (1 px) 20 à 64 ;
 * assombries à 30 % : 32 à 46 de luminosité.
 * Luminosité moyenne (0 à 255) en dessous de laquelle la photo est jugée trop sombre.
 */
const SEUIL_SOMBRE = 50;
/** Variance du laplacien (sur 360 px) en dessous de laquelle la photo est jugée floue. */
const SEUIL_FLOU = 100;

export class PhotoIllisible extends Error {}

async function decoder(fichier: Blob): Promise<ImageBitmap | HTMLImageElement> {
  // L'orientation de l'appareil photo (EXIF) est appliquée par le navigateur.
  if ("createImageBitmap" in window) {
    try {
      return await createImageBitmap(fichier, { imageOrientation: "from-image" });
    } catch {
      // Certains navigateurs refusent l'option : on passe par une balise <img>.
    }
  }
  const url = URL.createObjectURL(fichier);
  try {
    const image = new Image();
    image.decoding = "async";
    image.src = url;
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}

const versBlob = (canvas: HTMLCanvasElement, qualite: number, type = "image/jpeg") =>
  new Promise<Blob | null>((resoudre) => canvas.toBlob(resoudre, type, qualite));

const dimensions = (image: ImageBitmap | HTMLImageElement) => ({
  largeur: "naturalWidth" in image ? image.naturalWidth : image.width,
  hauteur: "naturalHeight" in image ? image.naturalHeight : image.height,
});

/** Dessine l'image réduite pour que son grand côté (ou sa largeur) ne dépasse pas « max ». */
function dessiner(image: ImageBitmap | HTMLImageElement, max: number, selon: "cote" | "largeur" = "cote") {
  const { largeur, hauteur } = dimensions(image);
  const echelle = Math.min(1, max / (selon === "largeur" ? largeur : Math.max(largeur, hauteur)));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(largeur * echelle));
  canvas.height = Math.max(1, Math.round(hauteur * echelle));
  const contexte = canvas.getContext("2d", { willReadFrequently: true });
  if (!contexte) throw new PhotoIllisible();
  contexte.fillStyle = "#ffffff"; // fond blanc pour les PNG transparents
  contexte.fillRect(0, 0, canvas.width, canvas.height);
  contexte.drawImage(image, 0, 0, canvas.width, canvas.height);
  return { canvas, contexte };
}

export async function compresserPhoto(fichier: Blob): Promise<Blob> {
  let image: ImageBitmap | HTMLImageElement;
  try {
    image = await decoder(fichier);
  } catch {
    throw new PhotoIllisible();
  }
  const { largeur, hauteur } = dimensions(image);
  if (!largeur || !hauteur) throw new PhotoIllisible();

  const { canvas } = dessiner(image, COTE_MAX);
  if ("close" in image) image.close();

  let resultat: Blob | null = null;
  for (const qualite of QUALITES) {
    resultat = await versBlob(canvas, qualite);
    if (resultat && resultat.size <= POIDS_CIBLE) break;
  }
  if (!resultat) throw new PhotoIllisible();
  return resultat;
}

/**
 * Versions WebP 480 px et 240 px de large, moins de 40 Ko chacune si possible.
 * null si le navigateur ne sait pas produire de WebP (anciens iPhone) : la fiche
 * affichera alors le JPEG d'origine.
 */
export async function versionsReduites(photo: Blob): Promise<{ v480: Blob; v240: Blob } | null> {
  try {
    const image = await decoder(photo);
    const versions: Blob[] = [];
    for (const largeur of [480, 240]) {
      const { canvas } = dessiner(image, largeur, "largeur");
      let blob: Blob | null = null;
      for (const qualite of [0.78, 0.7, 0.6, 0.5]) {
        blob = await versBlob(canvas, qualite, "image/webp");
        if (!blob || blob.type !== "image/webp") return null;
        if (blob.size <= 40 * 1024) break;
      }
      versions.push(blob!);
    }
    if ("close" in image) image.close();
    return { v480: versions[0], v240: versions[1] };
  } catch {
    return null;
  }
}

export type DefautPhoto = "sombre" | "floue";

/**
 * Repère une photo trop sombre ou floue, sur une copie réduite (rapide, même sur un
 * petit téléphone). Indicatif seulement : la personne peut toujours garder sa photo.
 * - sombre : luminosité moyenne très basse ;
 * - floue : peu de contours nets (variance du laplacien faible).
 */
export async function analyserPhoto(photo: Blob): Promise<DefautPhoto | null> {
  try {
    const image = await decoder(photo);
    const { canvas, contexte } = dessiner(image, 360);
    if ("close" in image) image.close();
    const { width: l, height: h } = canvas;
    const pixels = contexte.getImageData(0, 0, l, h).data;
    const gris = new Float32Array(l * h);
    let somme = 0;
    for (let i = 0; i < l * h; i++) {
      const v = 0.299 * pixels[i * 4] + 0.587 * pixels[i * 4 + 1] + 0.114 * pixels[i * 4 + 2];
      gris[i] = v;
      somme += v;
    }
    if (somme / (l * h) < SEUIL_SOMBRE) return "sombre";

    let n = 0;
    let moyenne = 0;
    let m2 = 0;
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < l - 1; x++) {
        const i = y * l + x;
        const lap = gris[i - l] + gris[i + l] + gris[i - 1] + gris[i + 1] - 4 * gris[i];
        n++;
        const ecart = lap - moyenne;
        moyenne += ecart / n;
        m2 += ecart * (lap - moyenne);
      }
    }
    return n > 0 && m2 / n < SEUIL_FLOU ? "floue" : null;
  } catch {
    return null;
  }
}
