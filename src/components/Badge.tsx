import type { LucideIcon } from "lucide-react";

type Tone = "alerte" | "retrouve" | "police" | "neutre";

const tones: Record<Tone, string> = {
  alerte: "bg-alerte text-blanc",
  retrouve: "bg-retrouve text-blanc",
  police: "bg-police text-blanc",
  neutre: "border-2 border-encre-douce text-encre",
};

/** Étiquette de statut : une icône et un mot, en couleur franche. */
export function Badge({ icon: Icon, tone, children }: { icon: LucideIcon; tone: Tone; children: string }) {
  return (
    <span className={`inline-flex items-center gap-2 rounded-sm px-3 py-1 text-base font-bold ${tones[tone]}`}>
      <Icon aria-hidden="true" className="size-5 shrink-0" strokeWidth={2.5} />
      {children}
    </span>
  );
}
