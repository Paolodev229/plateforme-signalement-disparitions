import Link from "next/link";
import { Search } from "lucide-react";
import type { Dictionary } from "@/i18n/get-dictionary";

/** Bandeau du haut, présent sur toutes les pages publiques. */
export function Entete({ t }: { t: Dictionary }) {
  return (
    <header className="bg-alerte text-blanc">
      <div className="mx-auto flex max-w-xl items-center px-4">
        <Link href="/" className="flex min-h-tap items-center gap-3 py-2 no-underline">
          <Search aria-hidden="true" className="size-7 shrink-0" strokeWidth={2.5} />
          <span className="font-titre text-lg font-bold leading-tight">{t.app.nom}</span>
        </Link>
      </div>
    </header>
  );
}
