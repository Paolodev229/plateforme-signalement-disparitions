import { Check } from "lucide-react";

/** « Vérifié par la police » : fond encre et coche jaune ; sur fond encre, fond blanc à 12 %. */
export function BadgeVerifie({ libelle, surFondSombre = false }: { libelle: string; surFondSombre?: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-sm font-bold ${
        surFondSombre ? "bg-surface/12 text-jaune" : "bg-encre text-surface"
      }`}
    >
      <Check aria-hidden="true" className="size-3.5 shrink-0 text-jaune" strokeWidth={3} />
      {libelle}
    </span>
  );
}
