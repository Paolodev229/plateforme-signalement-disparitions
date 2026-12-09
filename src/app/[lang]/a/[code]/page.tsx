import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowLeft, BadgeCheck, CircleCheck, Clock, Flag, MapPin, MessageCircle, Share2, ShieldCheck } from "lucide-react";
import { ActionLink } from "@/components/ActionLink";
import { Avertissement } from "@/components/Avertissement";
import { Badge } from "@/components/Badge";
import { Entete } from "@/components/Entete";
import { PhotoAvis } from "@/components/PhotoAvis";
import { Urgence } from "@/components/Urgence";
import { OG_LOCALE, isActiveLocale, type Locale } from "@/i18n/config";
import { format, getDictionary, type Dictionary } from "@/i18n/get-dictionary";
import { avisParCode, codesRecents, normaliserCode, urlAvis, urlMedia, type AvisAffiche } from "@/lib/avis";
import { numerosUrgence } from "@/lib/parametres";
import { TAILLE_APERCU } from "@/og/affiche";
import { agePersonne, dateCourte, dateLongue, genre, heure } from "@/lib/format";

export async function generateStaticParams() {
  return (await codesRecents()).map((code) => ({ code }));
}

export async function generateMetadata({ params }: PageProps<"/[lang]/a/[code]">): Promise<Metadata> {
  const { lang, code } = await params;
  const ref = normaliserCode(code);
  if (!isActiveLocale(lang) || !ref) return {};
  const [t, avis] = await Promise.all([getDictionary(lang), avisParCode(ref)]);
  if (!avis) return { title: t.introuvable.titre, robots: { index: false } };

  const g = genre(avis.sexe);
  const retrouve = avis.statut === "retrouve";
  const nom = avis.nom_affiche!;
  const titre = format(t.fiche.titreMeta, { statut: t.statut[retrouve ? "retrouve" : "recherche"][g], nom });
  const age = agePersonne(t, avis.age, avis.sexe);
  const description = retrouve
    ? format(t.apercu.descriptionRetrouve[g], { nom })
    : format(t.apercu.descriptionRecherche[g], { age, commune: avis.commune_nom!, date: dateCourte(avis.disparu_le!, lang) });
  const adresse = `/a/${avis.code}`;
  // La version change avec ce que montre l'image (statut, photo retirée, badge…) :
  // WhatsApp et Facebook gardent un aperçu en cache par adresse d'image.
  const version = empreinte([
    avis.statut, avis.confiance, avis.photo_path, avis.nom_affiche, avis.age, avis.sexe,
    avis.lieu_texte, avis.commune_nom, avis.disparu_le, avis.retrouve_le,
  ]);
  const image = {
    url: `/apercu/${avis.code}.png?v=${version}`,
    width: TAILLE_APERCU.width,
    height: TAILLE_APERCU.height,
    type: "image/png",
    alt: format(t.apercu.alt, { nom, age, lieu: avis.commune_nom! }),
  };
  return {
    title: titre,
    description,
    alternates: { canonical: adresse },
    // Remplace entièrement l'openGraph de la mise en page : on y remet le nom du site et la langue.
    openGraph: {
      title: titre,
      description,
      url: adresse,
      images: [image],
      type: "article",
      siteName: t.app.nom,
      locale: OG_LOCALE[lang],
    },
    twitter: { card: "summary_large_image", title: titre, description, images: [image] },
  };
}

/** Empreinte courte (FNV-1a) pour versionner l'adresse de l'image d'aperçu. */
function empreinte(valeurs: unknown[]) {
  let h = 0x811c9dc5;
  for (const c of JSON.stringify(valeurs)) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193);
  return (h >>> 0).toString(36);
}

export default async function PageAvis({ params }: PageProps<"/[lang]/a/[code]">) {
  // Lu hors de <Suspense> : un avis absent ou retiré renvoie une vraie erreur 404.
  // (La forme de la référence est déjà normalisée par le proxy.)
  const { lang, code } = await params;
  if (!isActiveLocale(lang)) notFound();
  const ref = normaliserCode(code);
  if (!ref) notFound();
  const [t, avis, numeros] = await Promise.all([getDictionary(lang), avisParCode(ref), numerosUrgence()]);
  if (!avis) notFound();

  return (
    <>
      <Entete t={t} />
      <main className="mx-auto max-w-xl pb-8">
        <ContenuFiche avis={avis} t={t} lang={lang} numeros={numeros} />
      </main>
    </>
  );
}

function ContenuFiche({
  avis,
  t,
  lang,
  numeros,
}: {
  avis: AvisAffiche;
  t: Dictionary;
  lang: Locale;
  numeros: Awaited<ReturnType<typeof numerosUrgence>>;
}) {
  const g = genre(avis.sexe);
  const retrouve = avis.statut === "retrouve";
  const statut = t.statut[retrouve ? "retrouve" : "recherche"][g];
  const nom = avis.nom_affiche!;
  const url = urlAvis(avis.code!);
  const ageTexte = agePersonne(t, avis.age, avis.sexe);

  const texteDePartage = retrouve
    ? format(t.partage.retrouve[g], { nom, url })
    : format(t.partage.recherche[g], {
        nom,
        age: avis.age == null ? t.personne.ageInconnu : format(t.personne.age, { age: avis.age }),
        date: dateCourte(avis.disparu_le!, lang),
        commune: avis.commune_nom!,
        url,
      });

  return (
    <article className="flex flex-col">
      {/* Bandeau de l'affiche */}
      <p
        className={`px-4 py-2 font-titre text-2xl font-bold uppercase tracking-wide text-blanc ${
          retrouve ? "bg-retrouve" : "bg-alerte"
        }`}
      >
        {statut}
      </p>

      <div className="flex flex-col gap-5 px-4 pt-5">
        <div className="flex flex-col items-center gap-4">
          <PhotoAvis chemin={avis.photo_path} nom={nom} libelleSansPhoto={t.fiche.pasDePhoto} taille="grande" />
          <div className="w-full">
            <h1 className="text-4xl">{nom}</h1>
            <p className="mt-1 text-xl">{ageTexte}</p>
          </div>
        </div>

        {retrouve && (
          <p className="flex gap-3 border-2 border-retrouve bg-retrouve-pale p-3 text-lg font-bold">
            <CircleCheck aria-hidden="true" className="mt-0.5 size-6 shrink-0 text-retrouve" />
            {format(t.fiche.retrouveMessage[g], { nom, date: dateCourte(avis.retrouve_le!, lang) })}
          </p>
        )}

        <section className="flex flex-col items-start gap-2">
          <h2 className="sr-only">{t.fiche.confiance}</h2>
          <Confiance avis={avis} t={t} lang={lang} />
        </section>


        <section className="flex flex-col gap-2 border-2 border-encre bg-blanc p-4">
          <h2 className="text-xl">{t.fiche.vuPourLaDerniereFois[g]}</h2>
          <p className="flex gap-2 text-lg">
            <MapPin aria-hidden="true" className="mt-1 size-5 shrink-0" />
            <span>
              <strong className="block">{avis.lieu_texte}</strong>
              {avis.commune_nom}, {avis.departement_nom}
            </span>
          </p>
          <p className="flex gap-2 text-lg">
            <Clock aria-hidden="true" className="mt-1 size-5 shrink-0" />
            <span>
              {format(t.fiche.le, { date: dateLongue(avis.disparu_le!, lang) })}, {heure(avis.disparu_le!, lang)}
            </span>
          </p>
        </section>

        {(avis.description || avis.description_audio_path) && (
          <section className="flex flex-col gap-2 border-2 border-encre bg-blanc p-4">
            <h2 className="text-xl">{t.fiche.description}</h2>
            {avis.description && <p className="whitespace-pre-line text-lg">{avis.description}</p>}
            {avis.description_audio_path && (
              <div className="flex flex-col gap-1">
                <p className="font-bold">{t.fiche.ecouterMessage}</p>
                <audio controls preload="none" src={urlMedia(avis.description_audio_path)} className="w-full" />
              </div>
            )}
          </section>
        )}

        <Avertissement titre={t.avertissement.arnaque} detail={t.avertissement.arnaqueDetail} />

        {!retrouve && (
          <div className="flex flex-col gap-2">
            <p>{t.fiche.aideTemoin}</p>
            <ActionLink href={`/a/${avis.code}/information`} icon={MessageCircle}>
              {t.actions.jaiUneInformation}
            </ActionLink>
          </div>
        )}

        <Urgence
          t={t}
          police={numeros.police}
          brigadeMineurs={avis.age != null && avis.age < 18 ? numeros.brigadeMineurs : null}
          recherche={!retrouve}
        />

        <ActionLink
          href={`https://wa.me/?text=${encodeURIComponent(texteDePartage)}`}
          icon={Share2}
          variant="whatsapp"
          prefetch={false}
        >
          {t.actions.partagerWhatsapp}
        </ActionLink>

        <div className="flex flex-col gap-1 border-t-2 border-trait pt-4 text-encre-douce">
          <p className="font-bold text-encre">{format(t.fiche.reference, { code: avis.code! })}</p>
          <p>{format(t.fiche.publieLe, { date: dateCourte(avis.created_at!, lang) })}</p>
        </div>

        <div className="flex flex-col gap-1">
          <Link
            href={`/a/${avis.code}/signaler`}
            prefetch={false}
            className="inline-flex min-h-tap items-center gap-2 font-bold text-encre underline"
          >
            <Flag aria-hidden="true" className="size-5" />
            {t.actions.signalerAvis}
          </Link>
          <Link href="/" className="inline-flex min-h-tap items-center gap-2 font-bold text-encre underline">
            <ArrowLeft aria-hidden="true" className="size-5" />
            {t.actions.tousLesAvis}
          </Link>
        </div>
      </div>
    </article>
  );
}

function Confiance({ avis, t, lang }: { avis: AvisAffiche; t: Dictionary; lang: Locale }) {
  const commissariat = avis.commissariat_nom ?? "";
  switch (avis.confiance) {
    case "verifie_police":
      return (
        <>
          <Badge icon={BadgeCheck} tone="police">{t.confiance.verifie_police}</Badge>
          <p>
            {format(t.confianceDetail.verifie_police, {
              commissariat: minusculeInitiale(commissariat),
              date: dateCourte(avis.verifie_le!, lang),
            })}
          </p>
        </>
      );
    case "verification_demandee":
      return (
        <>
          <Badge icon={Clock} tone="neutre">{t.confiance.verification_demandee}</Badge>
          <p>{format(t.confianceDetail.verification_demandee, { commissariat: minusculeInitiale(commissariat) })}</p>
        </>
      );
    case "confirme":
      return (
        <>
          <Badge icon={ShieldCheck} tone="neutre">{t.confiance.confirme}</Badge>
          <p>{t.confianceDetail.confirme}</p>
        </>
      );
    default:
      return (
        <>
          <Badge icon={ShieldCheck} tone="neutre">{t.confiance.proche}</Badge>
          <p>{t.confianceDetail.proche}</p>
        </>
      );
  }
}

/** « Commissariat central de Cotonou » → « commissariat central de Cotonou » (milieu de phrase). */
const minusculeInitiale = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
