import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import type { ComponentProps } from "react";

type Variant = "principal" | "secondaire" | "sombre" | "partage";

const styles: Record<Variant, string> = {
  principal: "bg-rouge text-surface hover:bg-rouge-fonce active:bg-rouge-fonce",
  secondaire: "border-2 border-trait bg-surface text-encre hover:border-encre",
  sombre: "bg-encre text-surface hover:bg-encre-douce",
  partage: "bg-vert-teinte text-vert-fonce hover:brightness-95",
};

/**
 * Bouton-lien d'action. L'icône est obligatoire et toujours accompagnée d'un mot
 * (règle du brief : jamais d'icône seule).
 */
export function ActionLink({
  icon: Icon,
  children,
  variant = "principal",
  compact = false,
  className = "",
  ...props
}: ComponentProps<typeof Link> & { icon: LucideIcon; variant?: Variant; compact?: boolean; children: string }) {
  return (
    <Link
      {...props}
      className={`inline-flex min-h-bouton w-full items-center justify-center rounded-md py-3 font-bold leading-tight no-underline ${
        compact ? "gap-2 px-2 text-base" : "gap-2.5 px-5 text-lg"
      } ${styles[variant]} ${className}`}
    >
      <Icon aria-hidden="true" className={`${compact ? "size-5" : "size-6"} shrink-0`} strokeWidth={2.25} />
      <span>{children}</span>
    </Link>
  );
}
