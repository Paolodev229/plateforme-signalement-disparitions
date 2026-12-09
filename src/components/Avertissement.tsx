import { TriangleAlert } from "lucide-react";

/** Avertissement anti-arnaque, présent sur chaque avis. */
export function Avertissement({ titre, detail }: { titre: string; detail: string }) {
  return (
    <p role="note" className="flex gap-2.5 text-encre-douce">
      <TriangleAlert aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-rouge" strokeWidth={2.2} />
      <span>
        <strong className="text-encre">{titre}</strong> {detail}
      </span>
    </p>
  );
}
