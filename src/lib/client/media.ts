// Adresse des photos publiques, sans charger la bibliothèque Supabase.
/** Adresse publique d'une photo d'avis (240 px si les versions réduites existent). */
export function adressePhoto(chemin: string, reduites: boolean) {
  const nom = reduites ? chemin.replace(/\.[a-z0-9]+$/i, "-240.webp") : chemin;
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/avis/${nom.split("/").map(encodeURIComponent).join("/")}`;
}
