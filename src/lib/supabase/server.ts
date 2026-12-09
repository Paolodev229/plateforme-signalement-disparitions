import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { supabasePublishableKey, supabaseUrl } from "./env";
import type { Database } from "./types";

/**
 * Client lié à la personne connectée (session dans les cookies), pour
 * « Mes avis », l'envoi d'informations et les espaces internes.
 * Lire les cookies rend la page dynamique : ne pas l'utiliser pour les pages publiques.
 */
export async function createClient() {
  const cookieStore = await cookies();
  return createServerClient<Database>(supabaseUrl(), supabasePublishableKey(), {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) cookieStore.set(name, value, options);
        } catch {
          // Appelé depuis un composant serveur : les cookies y sont en lecture seule.
          // Le rafraîchissement de session sera fait par le proxy (étape 6).
        }
      },
    },
  });
}
