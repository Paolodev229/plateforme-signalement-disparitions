import "server-only";
import { createClient } from "@supabase/supabase-js";
import { supabasePublishableKey, supabaseUrl } from "./env";
import type { Database } from "./types";

/**
 * Client pour les pages publiques (accueil, fiche d'un avis, image d'aperçu).
 * Il ne lit pas les cookies : il voit exactement ce que voit un visiteur
 * anonyme, et la page peut être mise en cache.
 */
export function createPublicClient() {
  return createClient<Database>(supabaseUrl(), supabasePublishableKey(), {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
