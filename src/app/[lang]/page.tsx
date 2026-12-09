import Link from "next/link";
import { Suspense } from "react";
import { Megaphone, Search } from "lucide-react";
import { notFound } from "next/navigation";
import { ActionLink } from "@/components/ActionLink";
import { CarteAvis } from "@/components/CarteAvis";
import { Entete } from "@/components/Entete";
import { isActiveLocale, type Locale } from "@/i18n/config";
import { format, getDictionary, type Dictionary } from "@/i18n/get-dictionary";
import { listerAvis, type StatutPublic } from "@/lib/avis";

const PAR_PAGE = 20;
const MAX = 200;

export default async function Accueil({ params, searchParams }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!isActiveLocale(lang)) notFound();
  const t = await getDictionary(lang);

  return (
    <>
      <Entete t={t} />
      <main className="mx-auto flex max-w-xl flex-col gap-5 px-4 py-5">
        <div className="flex flex-col gap-2">
          <h1 className="text-3xl">{t.accueil.titre}</h1>
          <p className="text-encre-douce">{t.accueil.intro}</p>
        </div>

        <ActionLink href="/signaler" icon={Megaphone}>
          {t.actions.signalerDisparition}
        </ActionLink>

        {/* La recherche et la liste dépendent de l'adresse (?q=…&statut=…) */}
        <Suspense fallback={<Resultats.Chargement t={t} />}>
          <Resultats t={t} lang={lang} searchParams={searchParams} />
        </Suspense>
      </main>
    </>
  );
}

async function Resultats({
  t,
  lang,
  searchParams,
}: {
  t: Dictionary;
  lang: Locale;
  searchParams: PageProps<"/[lang]">["searchParams"];
}) {
  const sp = await searchParams;
  const premier = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
  const statut: StatutPublic = premier(sp.statut) === "retrouve" ? "retrouve" : "recherche";
  const recherche = premier(sp.q).slice(0, 80).trim();
  const limite = Math.min(MAX, Math.max(PAR_PAGE, Number.parseInt(premier(sp.n), 10) || PAR_PAGE));

  const { avis, encore } = await listerAvis({ statut, recherche, limite });

  const lien = (changes: Record<string, string | number | undefined>) => {
    const p = new URLSearchParams();
    const valeurs = { q: recherche || undefined, statut: statut === "retrouve" ? "retrouve" : undefined, ...changes };
    for (const [k, v] of Object.entries(valeurs)) if (v !== undefined && v !== "") p.set(k, String(v));
    const qs = p.toString();
    return qs ? `/?${qs}` : "/";
  };

  return (
    <>
      <FormulaireRecherche t={t} valeur={recherche} statut={statut} />

      <nav aria-label={t.accueil.titre} className="grid grid-cols-2 border-2 border-encre">
        <Onglet href={lien({ statut: undefined, n: undefined })} actif={statut === "recherche"} ton="alerte">
          {t.accueil.ongletRecherches}
        </Onglet>
        <Onglet href={lien({ statut: "retrouve", n: undefined })} actif={statut === "retrouve"} ton="retrouve">
          {t.accueil.ongletRetrouves}
        </Onglet>
      </nav>

      {recherche && avis.length > 0 && (
        <p className="font-bold">{format(t.accueil.resultatsPour, { q: recherche })}</p>
      )}

      {avis.length === 0 ? (
        <div className="flex flex-col gap-3 border-2 border-trait bg-blanc p-4">
          <p className="text-lg">
            {recherche
              ? format(t.accueil.aucunResultat, { q: recherche })
              : statut === "retrouve"
                ? t.accueil.aucunRetrouve
                : t.accueil.aucunAvis}
          </p>
          {recherche && (
            <Link href={lien({ q: undefined, n: undefined })} className="font-bold underline">
              {t.accueil.effacerRecherche}
            </Link>
          )}
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {avis.map((a) => (
            <CarteAvis key={a.code} avis={a} t={t} lang={lang} />
          ))}
        </ul>
      )}

      {encore && limite < MAX && (
        <ActionLink href={lien({ n: limite + PAR_PAGE })} icon={Search} variant="secondaire" scroll={false} prefetch={false}>
          {t.actions.voirPlus}
        </ActionLink>
      )}
    </>
  );
}

Resultats.Chargement = function Chargement({ t }: { t: Dictionary }) {
  return (
    <>
      <FormulaireRecherche t={t} valeur="" statut="recherche" />
      <p aria-live="polite" className="text-encre-douce">
        {t.accueil.chargement}
      </p>
    </>
  );
};

/** Formulaire GET : fonctionne sans JavaScript, même sur un vieux téléphone. */
function FormulaireRecherche({ t, valeur, statut }: { t: Dictionary; valeur: string; statut: StatutPublic }) {
  return (
    <form action="/" method="get" role="search" className="flex flex-col gap-2">
      <label htmlFor="q" className="font-bold">
        {t.accueil.rechercheLabel}
      </label>
      <div className="flex gap-2">
        <input
          id="q"
          name="q"
          type="search"
          defaultValue={valeur}
          placeholder={t.accueil.recherchePlaceholder}
          maxLength={80}
          autoComplete="off"
          enterKeyHint="search"
          className="min-h-tap min-w-0 flex-1 rounded-md border-2 border-encre bg-blanc px-3 text-lg placeholder:text-encre-douce"
        />
        {statut === "retrouve" && <input type="hidden" name="statut" value="retrouve" />}
        <button
          type="submit"
          className="inline-flex min-h-tap items-center gap-2 rounded-md bg-encre px-4 font-bold text-blanc"
        >
          <Search aria-hidden="true" className="size-5" strokeWidth={2.5} />
          {t.actions.chercher}
        </button>
      </div>
    </form>
  );
}

function Onglet({
  href,
  actif,
  ton,
  children,
}: {
  href: string;
  actif: boolean;
  ton: "alerte" | "retrouve";
  children: string;
}) {
  const actifStyle = ton === "alerte" ? "bg-alerte text-blanc" : "bg-retrouve text-blanc";
  return (
    <Link
      href={href}
      aria-current={actif ? "page" : undefined}
      prefetch={false}
      className={`flex min-h-tap items-center justify-center px-2 text-lg font-bold no-underline ${
        actif ? actifStyle : "bg-blanc text-encre hover:bg-papier"
      }`}
    >
      {children}
    </Link>
  );
}
