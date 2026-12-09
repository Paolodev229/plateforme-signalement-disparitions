"use client";
import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "./types";

/** Client pour le navigateur (envoi de photos et de messages vocaux, connexion par SMS). */
export function createClient() {
  return createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  );
}
