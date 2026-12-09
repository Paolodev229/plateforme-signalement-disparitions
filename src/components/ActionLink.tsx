import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import type { ComponentProps } from "react";

type Variant = "principal" | "secondaire" | "whatsapp";

const styles: Record<Variant, string> = {
  principal: "bg-alerte text-blanc hover:bg-alerte-fonce active:bg-alerte-fonce",
  secondaire: "border-2 border-encre bg-blanc text-encre hover:bg-papier",
  whatsapp: "bg-whatsapp text-encre hover:brightness-95",
};

/**
 * Bouton-lien d'action. L'icône est obligatoire et toujours accompagnée d'un mot
 * (règle du brief : jamais d'icône seule).
 */
export function ActionLink({
  icon: Icon,
  children,
  variant = "principal",
  className = "",
  ...props
}: ComponentProps<typeof Link> & { icon: LucideIcon; variant?: Variant; children: string }) {
  return (
    <Link
      {...props}
      className={`inline-flex min-h-tap w-full items-center justify-center gap-3 rounded-md px-5 py-3 text-lg font-bold no-underline ${styles[variant]} ${className}`}
    >
      <Icon aria-hidden="true" className="size-6 shrink-0" strokeWidth={2.25} />
      <span>{children}</span>
    </Link>
  );
}
