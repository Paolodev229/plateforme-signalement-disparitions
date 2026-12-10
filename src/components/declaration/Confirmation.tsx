"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { lienWhatsapp } from "@/lib/partage";
import Link from "next/link";
import { Check, Copy, Eye, House, MessageSquare, RotateCcw, Share2, ShieldCheck } from "lucide-react";
import type { Dictionary } from "@/i18n/get-dictionary";
import type { Commune } from "@/lib/communes";
import { instantDisparition, type Brouillon } from "@/lib/declaration";
import { dateCourte, heure as heureLisible } from "@/lib/format";
import { SignatureDrapeau } from "@/components/SignatureDrapeau";
import { Bouton, remplir, useAdresseFichier } from "./ui";

type T = Dictionary["declaration"];

// Écran « L'avis est en ligne » : chargé à la demande, après la publication.
export default function Confirmation({
  t,
  url,
  code,
  brouillon: b,
  personne,
  partage,
  commune,
  photo,
  onNouvelle,
}: {
  t: T["fin"];
  url: string;
  code: string;
  brouillon: Brouillon;
  personne: Dictionary["personne"];
  partage: Dictionary["partage"]["recherche"];
  commune?: Commune;
  photo: Blob | null;
  onNouvelle: () => void;
}) {
  const apercu = useAdresseFichier(photo);
  const [copie, setCopie] = useState(false);
  const peutPartager = useSyncExternalStore(
    () => () => {},
    () => typeof navigator.share === "function",
    () => false,
  );
  const titre = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    window.scrollTo({ top: 0 });
    titre.current?.focus({ preventScroll: true });
  }, []);

  const nom = b.nom.trim();
  const prenom = nom.split(" ")[0];
  const age = b.age == null ? personne.ageInconnu : remplir(personne.age, { age: b.age });
  const instant = b.date && b.heure ? instantDisparition(b.date, b.heure) : null;
  const message = remplir(partage[b.sexe ?? "inconnu"], {
    nom,
    age,
    date: instant ? dateCourte(instant, "fr") : "",
    commune: commune?.nom ?? "",
    url,
  });

  const copier = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopie(true);
    } catch {
      window.prompt(t.copier, url);
    }
  };

  return (
    <div className="fixed inset-0 z-30 overflow-y-auto bg-encre text-surface">
      <div className="mx-auto flex min-h-full max-w-xl flex-col gap-6 px-6 pt-12 pb-8">
        <SignatureDrapeau />
        <span className="flex size-16 items-center justify-center rounded-lg bg-vert">
          <Check aria-hidden="true" className="size-8 text-surface" strokeWidth={3} />
        </span>
        <div className="flex flex-col gap-3">
          <h1 ref={titre} tabIndex={-1} className="text-[2.375rem] leading-[1.02] outline-none">
            {remplir(t.titre, { prenom, de: /^[aeiouyhàâäéèêëîïôöûüù]/i.test(prenom) ? t.deVoyelle : t.de })}
          </h1>
          <p className="text-[#d6d1ca]">
            <strong className="text-jaune">{t.important}</strong> {t.texte}
          </p>
        </div>

        {/* L'avis tel qu'il apparaîtra dans WhatsApp */}
        <div className="flex items-center gap-3 rounded-[24px] bg-fond p-3 text-encre">
          {apercu ? (
            // eslint-disable-next-line @next/next/no-img-element -- photo locale
            <img src={apercu} alt="" className="h-[88px] w-[76px] shrink-0 rounded-[16px] object-cover" />
          ) : (
            <span aria-hidden="true" className="flex h-[88px] w-[76px] shrink-0 items-end justify-center overflow-hidden rounded-[16px] bg-peche">
              <svg viewBox="0 0 80 92" className="h-[76px]">
                <circle cx="40" cy="34" r="18" className="fill-peche-fonce" />
                <path d="M6 92c2-20 16-32 34-32s32 12 34 32z" className="fill-peche-fonce" />
              </svg>
            </span>
          )}
          <div className="flex min-w-0 flex-col gap-1">
            <span className="self-start rounded-full bg-rouge px-2.5 py-0.5 text-xs font-bold tracking-wider text-surface uppercase">
              {t.etiquette}
            </span>
            <p className="font-titre text-xl">{`${prenom}, ${age}`}</p>
            <p className="text-sm text-encre-douce">
              {commune?.nom}
              {instant && ` · ${dateCourte(instant, "fr").replace(/ \d{4}$/, "")}, ${heureLisible(instant, "fr")}`}
            </p>
            <p className="truncate text-sm text-gris">{url.replace(/^https?:\/\//, "")}</p>
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          <a
            href={lienWhatsapp(message, "confirmation", code)}
            className="inline-flex min-h-bouton items-center justify-center gap-2.5 rounded-md bg-surface px-5 text-lg font-bold text-encre no-underline"
          >
            <MessageSquare aria-hidden="true" className="size-6 shrink-0" strokeWidth={2.25} />
            {t.whatsapp}
          </a>
          <div className="flex gap-2.5">
            <Bouton icone={copie ? Check : Copy} variante="voile" onClick={() => void copier()} className="flex-1 px-3">
              {copie ? t.copie : t.copier}
            </Bouton>
            {peutPartager && (
              <Bouton
                icone={Share2}
                variante="voile"
                onClick={() => void navigator.share({ text: message, url }).catch(() => {})}
                className="flex-1 px-3"
              >
                {t.autres}
              </Bouton>
            )}
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-lg bg-surface/8 p-4">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-sm bg-jaune">
            <ShieldCheck aria-hidden="true" className="size-5 text-encre" strokeWidth={2.4} />
          </span>
          <p className="text-sm text-[#e7e2db]">
            <strong className="text-surface">{t.plainteTitre}</strong>{" "}
            {t.plainteTexte}
          </p>
        </div>

        <div className="mt-auto flex flex-col">
          <Link href={`/a/${code}`} className="inline-flex min-h-tap items-center gap-2 font-bold text-surface underline underline-offset-4">
            <Eye aria-hidden="true" className="size-5" />
            {t.voir}
          </Link>
          <Link href="/" className="inline-flex min-h-tap items-center gap-2 font-bold text-surface underline underline-offset-4">
            <House aria-hidden="true" className="size-5" />
            {t.accueil}
          </Link>
          <button type="button" onClick={onNouvelle} className="inline-flex min-h-tap items-center gap-2 font-bold underline underline-offset-4">
            <RotateCcw aria-hidden="true" className="size-5" />
            {t.nouvelle}
          </button>
        </div>
      </div>
    </div>
  );
}
