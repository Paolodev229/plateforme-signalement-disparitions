// Lecture des variables d'environnement Supabase, avec un message clair si l'une manque.

function requise(nom: string, valeur: string | undefined): string {
  if (!valeur) {
    throw new Error(`Variable d'environnement manquante : ${nom}. Voir .env.example.`);
  }
  return valeur;
}

// Les variables NEXT_PUBLIC_ doivent être écrites en toutes lettres pour être
// intégrées au code du navigateur.
export const supabaseUrl = () => requise("NEXT_PUBLIC_SUPABASE_URL", process.env.NEXT_PUBLIC_SUPABASE_URL);
export const supabasePublishableKey = () =>
  requise("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
