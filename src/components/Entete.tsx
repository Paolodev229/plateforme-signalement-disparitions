import Link from "next/link";
import type { Dictionary } from "@/i18n/get-dictionary";

/** Bandeau sobre des pages secondaires (formulaire, page introuvable, pages d'attente). */
export function Entete({ t }: { t: Dictionary }) {
  return (
    <header className="border-b border-trait bg-fond">
      <div className="mx-auto flex max-w-xl items-center px-5">
        <Link href="/" className="flex min-h-tap items-center py-2 text-sm font-bold leading-tight text-encre-douce no-underline">
          {t.app.nom}
        </Link>
      </div>
    </header>
  );
}
