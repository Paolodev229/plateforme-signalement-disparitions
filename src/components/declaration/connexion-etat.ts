"use client";

import { useState } from "react";
import type { ErreurEnvoi } from "@/lib/client/publication";
import type { Dictionary } from "@/i18n/get-dictionary";

// À part de Connexion.tsx pour ne pas alourdir le formulaire de déclaration,
// qui n'utilise que les écrans.

type T = Dictionary["declaration"];

/**
 * État de la connexion par SMS : demande du code (sauf si ce numéro est déjà
 * confirmé sur ce téléphone), puis vérification. Le client Supabase n'est chargé
 * qu'au moment de demander le code.
 */
export function useConnexion() {
  const [telephone, setTelephone] = useState("");
  const [sansCode, setSansCode] = useState(false);
  const [dernierEnvoi, setDernierEnvoi] = useState(0);

  async function demanderCode(numero: string): Promise<ErreurEnvoi | null> {
    const p = await import("@/lib/client/publication");
    setTelephone(numero);
    if (await p.dejaConnecte(numero)) {
      setSansCode(true);
      return null;
    }
    setSansCode(false);
    const r = await p.envoyerCode(numero);
    if (!r.ok) return r.erreur;
    setDernierEnvoi(Date.now());
    return null;
  }

  /** Vérifie le code (null : déjà confirmé). Ensuite, un nouvel essai se fait sans code. */
  async function verifier(code: string | null): Promise<ErreurEnvoi | null> {
    if (code === null) return null;
    const p = await import("@/lib/client/publication");
    const v = await p.verifierCode(telephone, code);
    if (!v.ok) return v.erreur;
    setSansCode(true);
    return null;
  }

  return { telephone, sansCode, dernierEnvoi, demanderCode, verifier, renvoyer: () => demanderCode(telephone) };
}

/** Textes des écrans de connexion adaptés à un autre usage que la publication d'un avis. */
export function textesConnexion(
  t: T,
  s: {
    aide: string;
    valider: string;
    envoi: string;
    envoiFichiers?: string;
    pret: string;
    reessayer: string;
    limiteJour: string;
    compteBloque: string;
  },
): T {
  return {
    ...t,
    telephone: { ...t.telephone, aide: s.aide },
    code: {
      ...t.code,
      valider: s.valider,
      publication: s.envoi,
      envoiFichiers: s.envoiFichiers ?? s.envoi,
      reessayer: s.reessayer,
    },
    recap: { ...t.recap, pret: s.pret },
    envoi: { ...t.envoi, limiteJour: s.limiteJour, compteBloque: s.compteBloque },
  };
}
