import Link from "next/link";
import { lienWhatsapp } from "@/lib/partage";
import { Suspense } from "react";
import { Check, Megaphone, MessageCircle, Search, Share } from "lucide-react";
import { notFound } from "next/navigation";
import { ActionLink } from "@/components/ActionLink";
import { BadgeVerifie } from "@/components/BadgeVerifie";
import { BarreNavigation } from "@/components/BarreNavigation";
import { CarteAvis, type Carte } from "@/components/CarteAvis";
import { PhotoAvis } from "@/components/PhotoAvis";
import { SignatureDrapeau } from "@/components/SignatureDrapeau";
import { TempsRelatif } from "@/components/TempsRelatif";
import { isActiveLocale, type Locale } from "@/i18n/config";
import { format, getDictionary, type Dictionary } from "@/i18n/get-dictionary";
import { dernierRetrouve, listerAvis, urlAvis, type StatutPublic } from "@/lib/avis";
import { dateCourte, genre, heure } from "@/lib/format";

const PAR_PAGE = 20;
const MAX = 200;
/** L'encart « dernier retrouvé » disparaît après ce délai. */
const JOURS_ENCART_RETROUVE = 7;

export default async function Accueil({ params, searchParams }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!isActiveLocale(lang)) notFound();
  const t = await getDictionary(lang);

  return (
    <>
      <main className="mx-auto flex max-w-xl flex-col gap-5 px-5 pt-4 pb-32">
        <div className="flex flex-col gap-3">
          <p className="text-sm font-bold leading-tight text-encre-douce">{t.app.nom}</p>
          <h1 className="text-3xl">{t.accueil.titre}</h1>
          <SignatureDrapeau />
        </div>

        {/* La recherche et la liste dépendent de l'adresse (?q=…&statut=…) */}
        <Suspense fallback={<Resultats.Chargement t={t} />}>
          <Resultats t={t} lang={lang} searchParams={searchParams} />
        </Suspense>
      </main>
      <BarreNavigation t={t} actuelle="accueil" />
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
  // Vue par défaut : l'avis le plus récent en carte d'alerte, le dernier retrouvé en bonne nouvelle.
  const vueParDefaut = statut === "recherche" && !recherche;

  const [{ avis, encore }, encartRetrouve] = await Promise.all([
    listerAvis({ statut, recherche, limite }),
    vueParDefaut ? dernierRetrouve(JOURS_ENCART_RETROUVE) : undefined,
  ]);
  const alerte = vueParDefaut ? avis[0] : undefined;
  const suite = alerte ? avis.slice(1) : avis;

  const lien = (changes: Record<string, string | number | undefined>) => {
    const p = new URLSearchParams();
    const valeurs = { q: recherche || undefined, statut: statut === "retrouve" ? "retrouve" : undefined, ...changes };
    for (const [k, v] of Object.entries(valeurs)) if (v !== undefined && v !== "") p.set(k, String(v));
    const qs = p.toString();
    return qs ? `/?${qs}` : "/";
  };

  return (
    <>
      {alerte && (
        <>
          <CarteAlerte avis={alerte} t={t} lang={lang} />
          <ActionLink href="/signaler" icon={Megaphone} prefetch={false}>
            {t.actions.signalerDisparition}
          </ActionLink>
        </>
      )}

      <FormulaireRecherche t={t} valeur={recherche} statut={statut} />

      <nav aria-label={t.accueil.listeTitre} className="grid grid-cols-2 gap-1 rounded-full bg-surface p-1">
        <Onglet href={lien({ statut: undefined, n: undefined })} actif={statut === "recherche"} ton="rouge">
          {t.accueil.ongletRecherches}
        </Onglet>
        <Onglet href={lien({ statut: "retrouve", n: undefined })} actif={statut === "retrouve"} ton="vert">
          {t.accueil.ongletRetrouves}
        </Onglet>
      </nav>

      <section aria-labelledby="titre-liste" className="flex flex-col gap-3">
        <h2 id="titre-liste" className="text-xl">
          {recherche
            ? format(t.accueil.resultatsPour, { q: recherche })
            : statut === "retrouve"
              ? t.accueil.listeRetrouves
              : t.accueil.listeTitre}
        </h2>

        {avis.length === 0 ? (
          <div className="flex flex-col gap-3 rounded-lg bg-surface p-4">
            <p className="text-lg">
              {recherche
                ? format(t.accueil.aucunResultat, { q: recherche })
                : statut === "retrouve"
                  ? t.accueil.aucunRetrouve
                  : t.accueil.aucunAvis}
            </p>
            {recherche && (
              <Link href={lien({ q: undefined, n: undefined })} className="font-bold underline underline-offset-4">
                {t.accueil.effacerRecherche}
              </Link>
            )}
          </div>
        ) : (
          suite.length > 0 && (
            <ul className="grid grid-cols-2 gap-3">
              {suite.map((a, i) => (
                <CarteAvis key={a.code} avis={a} t={t} lang={lang} prioritaire={!alerte && i === 0} />
              ))}
            </ul>
          )
        )}

        {encore && limite < MAX && (
          <ActionLink href={lien({ n: limite + PAR_PAGE })} icon={Search} variant="secondaire" scroll={false} prefetch={false}>
            {t.actions.voirPlus}
          </ActionLink>
        )}
      </section>

      {encartRetrouve && <BonneNouvelle avis={encartRetrouve} t={t} />}
    </>
  );
}

/** Carte d'alerte : l'avis le plus récent, sur fond encre. */
function CarteAlerte({ avis, t, lang }: { avis: Carte; t: Dictionary; lang: Locale }) {
  const g = genre(avis.sexe);
  const nom = avis.nom_affiche!;
  const nomAge = avis.age == null ? nom : `${nom}, ${format(t.personne.age, { age: avis.age }).replace(" ", "\u00a0")}`;
  const enfant = avis.age != null && avis.age < 18;
  const partage = format(t.partage.recherche[g], {
    nom,
    age: avis.age == null ? t.personne.ageInconnu : format(t.personne.age, { age: avis.age }),
    date: dateCourte(avis.disparu_le!, lang),
    commune: avis.commune_nom!,
    url: urlAvis(avis.code!),
  });

  return (
    <section aria-labelledby="alerte-nom" className="flex flex-col gap-3.5 rounded-xl bg-encre p-4 text-surface">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-2 rounded-full bg-rouge px-3 py-1 text-xs font-bold tracking-wider uppercase">
          <span aria-hidden="true" className="size-[7px] rounded-full bg-surface" />
          {enfant ? t.accueil.alerteEnfant : t.accueil.alerte}
        </span>
        <span className="text-sm text-gris-clair">
          <TempsRelatif iso={avis.disparu_le!} modele={t.duree.depuis} unites={t.duree} texteServeur="" />
        </span>
      </div>

      <Link href={`/a/${avis.code}`} prefetch={false} className="flex items-center gap-3.5 text-surface no-underline">
        <PhotoAvis
          chemin={avis.photo_path}
          reduites={avis.photo_reduites}
          nom={nom}
          libelleSansPhoto={t.fiche.pasDePhoto}
          mention={t.fiche.photoAAjouter}
          taille="alerte"
        />
        <div className="flex min-w-0 flex-col gap-1.5">
          <p id="alerte-nom" className="font-titre text-2xl">
            {nomAge}
          </p>
          <p className="text-sm text-trait">
            {format(t.accueil.vuLe[g], { date: dateCourte(avis.disparu_le!, lang).replace(/ \d{4}$/, "") })},{" "}
            {format(t.accueil.vers, { heure: heure(avis.disparu_le!, lang) })}
            <br />
            {avis.commune_nom}
          </p>
          {avis.confiance === "verifie_police" && <BadgeVerifie libelle={t.confiance.verifie_police} surFondSombre />}
        </div>
      </Link>

      <div className="flex gap-2.5">
        <Link
          href={`/a/${avis.code}/information`}
          prefetch={false}
          className="flex min-h-tap flex-1 items-center justify-center gap-2 rounded-sm bg-surface px-2 font-bold text-encre no-underline"
        >
          <MessageCircle aria-hidden="true" className="size-4 shrink-0" strokeWidth={2.4} />
          {t.accueil.jaiUneInfo}
        </Link>
        <a
          href={lienWhatsapp(partage, "accueil", avis.code!)}
          className="flex min-h-tap flex-1 items-center justify-center gap-2 rounded-sm bg-surface/12 px-2 font-bold text-surface no-underline"
        >
          <Share aria-hidden="true" className="size-4 shrink-0" strokeWidth={2.4} />
          {t.accueil.partager}
        </a>
      </div>
    </section>
  );
}

/**
 * Encart de bonne nouvelle : la dernière personne retrouvée (7 jours au plus).
 * Pour un mineur : prénom et âge seulement, et jamais de photo.
 */
function BonneNouvelle({ avis, t }: { avis: Carte; t: Dictionary }) {
  const g = genre(avis.sexe);
  const age = avis.age == null ? t.personne.ageInconnu.toLowerCase() : format(t.personne.age, { age: avis.age });
  const mineur = avis.age == null || avis.age < 18;
  const nom = mineur ? avis.nom_affiche!.trim().split(/\s+/)[0] : avis.nom_affiche!;
  return (
    <Link
      href={`/a/${avis.code}`}
      prefetch={false}
      className="flex items-center gap-3 rounded-lg bg-vert-teinte px-4 py-3.5 text-vert-fonce no-underline"
    >
      {!mineur && avis.photo_path ? (
        <PhotoAvis
          chemin={avis.photo_path}
          reduites={avis.photo_reduites}
          nom={nom}
          libelleSansPhoto={t.fiche.pasDePhoto}
          taille="vignette"
          prioritaire={false}
        />
      ) : (
        <span className="flex size-11 shrink-0 items-center justify-center rounded-sm bg-vert">
          <Check aria-hidden="true" className="size-[22px] text-surface" strokeWidth={2.6} />
        </span>
      )}
      <span className="text-sm leading-snug">
        <strong>{format(t.accueil.bonneNouvelle[g], { nom, age })}</strong> {t.accueil.bonneNouvelleDetail}
      </span>
    </Link>
  );
}

Resultats.Chargement = function Chargement({ t }: { t: Dictionary }) {
  return (
    <>
      <FormulaireRecherche t={t} valeur="" statut="recherche" />
      <p aria-live="polite" className="text-gris">
        {t.accueil.chargement}
      </p>
    </>
  );
};

/** Formulaire GET : fonctionne sans JavaScript, même sur un vieux téléphone. */
function FormulaireRecherche({ t, valeur, statut }: { t: Dictionary; valeur: string; statut: StatutPublic }) {
  return (
    <form id="chercher" action="/" method="get" role="search" className="flex scroll-mt-4 flex-col gap-2">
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
          className="min-h-tap min-w-0 flex-1 rounded-md border-2 border-trait bg-surface px-4 text-lg placeholder:text-gris focus:border-encre"
        />
        {statut === "retrouve" && <input type="hidden" name="statut" value="retrouve" />}
        <button
          type="submit"
          className="inline-flex min-h-tap items-center gap-2 rounded-md bg-encre px-4 font-bold text-surface"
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
  ton: "rouge" | "vert";
  children: string;
}) {
  const actifStyle = ton === "rouge" ? "bg-rouge text-surface" : "bg-vert text-surface";
  return (
    <Link
      href={href}
      aria-current={actif ? "page" : undefined}
      prefetch={false}
      className={`flex min-h-tap items-center justify-center rounded-full px-2 font-bold no-underline ${
        actif ? actifStyle : "text-encre-douce hover:text-encre"
      }`}
    >
      {children}
    </Link>
  );
}
