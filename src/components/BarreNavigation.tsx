import Link from "next/link";
import { CircleHelp, ClipboardList, House, Plus, Search, type LucideIcon } from "lucide-react";
import type { Dictionary } from "@/i18n/get-dictionary";

type Page = "accueil" | "chercher" | "mes-avis" | "aide";

/**
 * Barre du bas flottante : Accueil, Chercher, Signaler (bouton central), Mes avis, Aide.
 * Les pages qui l'affichent réservent de la place en bas (pb-32).
 */
export function BarreNavigation({ t, actuelle }: { t: Dictionary; actuelle?: Page }) {
  const n = t.navigation;
  return (
    <nav
      aria-label={n.titre}
      className="fixed inset-x-3.5 bottom-4 z-20 mx-auto flex h-[72px] max-w-[34rem] items-center justify-around rounded-xl bg-surface px-2 shadow-flottant"
    >
      <Lien href="/" icone={House} actif={actuelle === "accueil"}>
        {n.accueil}
      </Lien>
      <Lien href="/#chercher" icone={Search} actif={actuelle === "chercher"}>
        {n.chercher}
      </Lien>
      <Link
        href="/signaler"
        className="-mt-[30px] flex min-w-16 flex-col items-center gap-0.5 text-xs font-bold text-rouge no-underline"
      >
        <span className="flex size-[62px] items-center justify-center rounded-lg border-[5px] border-fond bg-rouge">
          <Plus aria-hidden="true" className="size-[26px] text-surface" strokeWidth={2.8} />
        </span>
        {n.signaler}
      </Link>
      <Lien href="/mes-avis" icone={ClipboardList} actif={actuelle === "mes-avis"}>
        {n.mesAvis}
      </Lien>
      <Lien href="/aide" icone={CircleHelp} actif={actuelle === "aide"}>
        {n.aide}
      </Lien>
    </nav>
  );
}

function Lien({ href, icone: Icone, actif, children }: { href: string; icone: LucideIcon; actif: boolean; children: string }) {
  return (
    <Link
      href={href}
      aria-current={actif ? "page" : undefined}
      prefetch={false}
      className={`flex min-h-tap min-w-14 flex-col items-center justify-center gap-0.5 text-xs no-underline ${
        actif ? "font-bold text-encre" : "text-gris"
      }`}
    >
      <Icone aria-hidden="true" className="size-[22px]" strokeWidth={actif ? 2.6 : 2} />
      {children}
    </Link>
  );
}
