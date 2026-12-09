import "server-only";
import { createClient } from "@supabase/supabase-js";
import { supabaseUrl } from "./env";
import type { Database } from "./types";

/**
 * Client avec la clé secrète : il contourne la Row Level Security.
 * Serveur uniquement, et seulement quand aucune autre solution n'existe
 * (tâches d'administration). Ne jamais l'utiliser pour répondre à un visiteur.
 */
export function createAdminClient() {
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!secret) throw new Error("Variable d'environnement manquante : SUPABASE_SECRET_KEY. Voir .env.example.");
  return createClient<Database>(supabaseUrl(), secret, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
