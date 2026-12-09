/**
 * Brouillon de déclaration gardé sur le téléphone : si la page se recharge (réseau
 * coupé, appel entrant, onglet fermé), la personne reprend où elle en était.
 * Textes dans localStorage, photo et message vocal dans IndexedDB.
 * Rien n'est envoyé au serveur avant la publication.
 */
import { BROUILLON_VIDE, type Brouillon } from "@/lib/declaration";

const CLE = "declaration-brouillon-v1";
const BASE = "declaration";
const MAGASIN = "fichiers";

export type Sauvegarde = { brouillon: Brouillon; etape: string };

export function lireBrouillon(): Sauvegarde | null {
  try {
    const brut = localStorage.getItem(CLE);
    if (!brut) return null;
    const lu = JSON.parse(brut) as Sauvegarde;
    return { etape: lu.etape, brouillon: { ...BROUILLON_VIDE, ...lu.brouillon } };
  } catch {
    return null;
  }
}

export function ecrireBrouillon(sauvegarde: Sauvegarde) {
  try {
    localStorage.setItem(CLE, JSON.stringify(sauvegarde));
  } catch {
    // Stockage plein ou désactivé : le formulaire marche quand même, sans reprise.
  }
}

function ouvrir(): Promise<IDBDatabase> {
  return new Promise((resoudre, rejeter) => {
    const requete = indexedDB.open(BASE, 1);
    requete.onupgradeneeded = () => requete.result.createObjectStore(MAGASIN);
    requete.onsuccess = () => resoudre(requete.result);
    requete.onerror = () => rejeter(requete.error);
  });
}

async function operation(mode: IDBTransactionMode, action: (m: IDBObjectStore) => IDBRequest) {
  const base = await ouvrir();
  try {
    return await new Promise<unknown>((resoudre, rejeter) => {
      const requete = action(base.transaction(MAGASIN, mode).objectStore(MAGASIN));
      requete.onsuccess = () => resoudre(requete.result);
      requete.onerror = () => rejeter(requete.error);
    });
  } finally {
    base.close();
  }
}

export type NomFichier = "photo" | "audio";

export async function lireFichier(nom: NomFichier): Promise<Blob | null> {
  try {
    return ((await operation("readonly", (m) => m.get(nom))) as Blob | undefined) ?? null;
  } catch {
    return null;
  }
}

export async function ecrireFichier(nom: NomFichier, fichier: Blob | null) {
  try {
    await operation("readwrite", (m) => (fichier ? m.put(fichier, nom) : m.delete(nom)));
  } catch {
    // Sans IndexedDB, le fichier reste en mémoire jusqu'à la fin de la déclaration.
  }
}

export async function effacerBrouillon() {
  try {
    localStorage.removeItem(CLE);
  } catch {}
  await ecrireFichier("photo", null);
  await ecrireFichier("audio", null);
}
