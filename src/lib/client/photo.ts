/**
 * Compression de la photo dans le téléphone avant l'envoi (réseau 3G, forfaits limités) :
 * 1080 px sur le grand côté, JPEG, viser moins de 250 Ko.
 * Chargé seulement quand la personne choisit une photo (import dynamique).
 */
const COTE_MAX = 1080;
const POIDS_CIBLE = 250 * 1024;
const QUALITES = [0.8, 0.7, 0.6, 0.5];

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

const versBlob = (canvas: HTMLCanvasElement, qualite: number) =>
  new Promise<Blob | null>((resoudre) => canvas.toBlob(resoudre, "image/jpeg", qualite));

export async function compresserPhoto(fichier: Blob): Promise<Blob> {
  let image: ImageBitmap | HTMLImageElement;
  try {
    image = await decoder(fichier);
  } catch {
    throw new PhotoIllisible();
  }
  const largeur = "naturalWidth" in image ? image.naturalWidth : image.width;
  const hauteur = "naturalHeight" in image ? image.naturalHeight : image.height;
  if (!largeur || !hauteur) throw new PhotoIllisible();

  const echelle = Math.min(1, COTE_MAX / Math.max(largeur, hauteur));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(largeur * echelle);
  canvas.height = Math.round(hauteur * echelle);
  const contexte = canvas.getContext("2d");
  if (!contexte) throw new PhotoIllisible();
  contexte.fillStyle = "#ffffff"; // fond blanc pour les PNG transparents
  contexte.fillRect(0, 0, canvas.width, canvas.height);
  contexte.drawImage(image, 0, 0, canvas.width, canvas.height);
  if ("close" in image) image.close();

  let resultat: Blob | null = null;
  for (const qualite of QUALITES) {
    resultat = await versBlob(canvas, qualite);
    if (resultat && resultat.size <= POIDS_CIBLE) break;
  }
  if (!resultat) throw new PhotoIllisible();
  return resultat;
}
