import { TriangleAlert } from "lucide-react";

/** Avertissement anti-arnaque, présent sur chaque avis. */
export function Avertissement({ titre, detail }: { titre: string; detail: string }) {
  return (
    <div role="note" className="flex gap-3 border-l-4 border-alerte bg-alerte-pale p-3">
      <TriangleAlert aria-hidden="true" className="mt-0.5 size-6 shrink-0 text-alerte" />
      <p>
        <strong className="block">{titre}</strong>
        {detail}
      </p>
    </div>
  );
}
