import Link from "next/link";
import { lienWhatsapp as lienPartage } from "@/lib/partage";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowLeft, Check, ChevronLeft, Clock, Flag, FlaskConical, MapPin, MessageCircle, Share, ShieldCheck } from "lucide-react";
import { ActionLink } from "@/components/ActionLink";
import { Avertissement } from "@/components/Avertissement";
import { BadgeVerifie } from "@/components/BadgeVerifie";
import { PhotoAvis } from "@/components/PhotoAvis";
import { SignatureDrapeau } from "@/components/SignatureDrapeau";
import { TempsRelatif } from "@/components/TempsRelatif";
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
    avis.lieu_texte, avis.commune_nom, avis.disparu_le, avis.retrouve_le, avis.fictif,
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

  return <ContenuFiche avis={avis} t={t} lang={lang} numeros={numeros} />;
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
  const lienWhatsapp = lienPartage(texteDePartage, "fiche", avis.code!);

  return (
    <main className="mx-auto max-w-xl pb-32">
      {avis.fictif && (
        <p className="flex items-center justify-center gap-2 bg-jaune px-4 py-2 text-center text-sm font-bold text-encre">
          <FlaskConical aria-hidden="true" className="size-4 shrink-0" strokeWidth={2.4} />
          {t.fiche.fictif}
        </p>
      )}
      <article className="flex flex-col">
        {/* Photo en haut, boutons ronds et pastille de statut */}
        <div className="relative">
          <PhotoAvis
            chemin={avis.photo_path}
            reduites={avis.photo_reduites}
            nom={nom}
            libelleSansPhoto={t.fiche.pasDePhoto}
            mention={retrouve ? undefined : t.fiche.photoAAjouter}
            taille="bandeau"
          />
          <Link
            href="/"
            aria-label={t.fiche.retour}
            className="absolute top-4 left-4 flex size-11 items-center justify-center rounded-full bg-surface"
          >
            <ChevronLeft aria-hidden="true" className="size-5" strokeWidth={2.4} />
          </Link>
          <a
            href={lienWhatsapp}
            aria-label={t.fiche.partagerWhatsapp}
            className="absolute top-4 right-4 flex size-11 items-center justify-center rounded-full bg-surface"
          >
            <Share aria-hidden="true" className="size-[18px]" strokeWidth={2.2} />
          </a>
          <p
            className={`absolute bottom-11 left-4 inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-bold text-surface ${
              retrouve ? "bg-vert" : "bg-rouge"
            }`}
          >
            <span aria-hidden="true" className="size-2 rounded-full bg-surface" />
            {retrouve ? (
              statut
            ) : (
              <TempsRelatif
                iso={avis.disparu_le!}
                modele={t.duree.rechercheDepuis[g]}
                unites={t.duree}
                texteServeur={statut}
              />
            )}
          </p>
        </div>

        {/* Volet crème qui chevauche la photo */}
        <div className="relative -mt-8 flex flex-col gap-4 rounded-t-2xl bg-fond px-5 pt-3.5">
          <SignatureDrapeau className="self-center" />

          <div>
            <div className="flex items-start justify-between gap-3">
              <h1 className="text-3xl">{nom}</h1>
              <span className="whitespace-nowrap pt-1.5 text-sm text-gris">{avis.code}</span>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className="text-encre-douce">{ageTexte}</span>
              {avis.confiance === "verifie_police" && <BadgeVerifie libelle={t.confiance.verifie_police} />}
            </div>
          </div>

          {retrouve && (
            <p className="flex gap-3 rounded-lg bg-vert-teinte p-4 text-vert-fonce">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-sm bg-vert">
                <Check aria-hidden="true" className="size-5 text-surface" strokeWidth={2.6} />
              </span>
              <span className="font-bold">
                {format(t.fiche.retrouveMessage[g], { nom, date: dateCourte(avis.retrouve_le!, lang) })}
              </span>
            </p>
          )}

          <div className="flex flex-col gap-2.5">
            {/* Vu pour la dernière fois */}
            <section className="flex items-center gap-3 rounded-md bg-surface p-3.5">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-sm bg-rouge-teinte">
                <MapPin aria-hidden="true" className="size-5 text-rouge" strokeWidth={2.2} />
              </span>
              <div className="min-w-0">
                <h2 className="font-texte text-sm font-normal tracking-normal text-gris">{t.fiche.vuPourLaDerniereFois[g]}</h2>
                <p className="font-bold">{avis.lieu_texte}</p>
                <p className="text-sm text-encre-douce">
                  {avis.commune_nom}, {avis.departement_nom}
                </p>
                <p className="text-sm text-encre-douce">
                  {format(t.fiche.quand, { date: dateLongue(avis.disparu_le!, lang), heure: heure(avis.disparu_le!, lang) })}
                </p>
              </div>
            </section>

            {(avis.description || avis.description_audio_path) && (
              <section className="flex flex-col gap-1 rounded-md bg-surface p-3.5">
                <h2 className="font-texte text-sm font-normal tracking-normal text-gris">{t.fiche.description}</h2>
                {avis.description && <p className="whitespace-pre-line font-bold leading-snug">{avis.description}</p>}
                {avis.description_audio_path && (
                  <div className="mt-1 flex flex-col gap-1">
                    <p className="text-sm font-bold">{t.fiche.ecouterMessage}</p>
                    <audio controls preload="none" src={urlMedia(avis.description_audio_path)} className="w-full" />
                  </div>
                )}
              </section>
            )}

            <section className="flex flex-col items-start gap-1 rounded-md bg-surface p-3.5">
              <h2 className="font-texte text-sm font-normal tracking-normal text-gris">{t.fiche.confiance}</h2>
              <Confiance avis={avis} t={t} lang={lang} />
            </section>
          </div>

          <Avertissement titre={t.avertissement.court} detail={t.avertissement.courtSuite} />

          {!retrouve && <p className="text-encre-douce">{t.fiche.aideTemoin}</p>}

          <Urgence
            t={t}
            police={numeros.police}
            brigadeMineurs={avis.age != null && avis.age < 18 ? numeros.brigadeMineurs : null}
            recherche={!retrouve}
          />

          <div className="flex flex-col gap-1 border-t border-trait pt-4 text-sm text-gris">
            <p>{format(t.fiche.reference, { code: avis.code! })}</p>
            <p>{format(t.fiche.publieLe, { date: dateCourte(avis.created_at!, lang) })}</p>
          </div>

          <div className="flex flex-col">
            <Link
              href={`/a/${avis.code}/signaler`}
              prefetch={false}
              className="inline-flex min-h-tap items-center gap-2 font-bold text-encre underline underline-offset-4"
            >
              <Flag aria-hidden="true" className="size-5" />
              {t.actions.signalerAvis}
            </Link>
            <Link href="/" className="inline-flex min-h-tap items-center gap-2 font-bold text-encre underline underline-offset-4">
              <ArrowLeft aria-hidden="true" className="size-5" />
              {t.actions.tousLesAvis}
            </Link>
          </div>
        </div>
      </article>

      {/* Barre du bas fixe : Partager et J'ai une information */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-trait bg-fond">
        <div className="mx-auto flex max-w-xl gap-2.5 px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          <ActionLink href={lienWhatsapp} icon={Share} variant="partage" prefetch={false} compact className="flex-1">
            {t.fiche.partager}
          </ActionLink>
          {!retrouve && (
            <ActionLink
              href={`/a/${avis.code}/information`}
              icon={MessageCircle}
              variant="sombre"
              prefetch={false}
              compact className="flex-[1.6]"
            >
              {t.actions.jaiUneInformation}
            </ActionLink>
          )}
        </div>
      </div>
    </main>
  );
}

function Confiance({ avis, t, lang }: { avis: AvisAffiche; t: Dictionary; lang: Locale }) {
  const commissariat = avis.commissariat_nom ?? "";
  switch (avis.confiance) {
    case "verifie_police":
      return (
        <>
          <BadgeVerifie libelle={t.confiance.verifie_police} />
          <p className="text-sm text-encre-douce">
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
          <p className="flex items-center gap-1.5 font-bold">
            <Clock aria-hidden="true" className="size-4 shrink-0" />
            {t.confiance.verification_demandee}
          </p>
          <p className="text-sm text-encre-douce">
            {format(t.confianceDetail.verification_demandee, { commissariat: minusculeInitiale(commissariat) })}
          </p>
        </>
      );
    default: {
      const niveau = avis.confiance === "confirme" ? "confirme" : "proche";
      return (
        <>
          <p className="flex items-center gap-1.5 font-bold">
            <ShieldCheck aria-hidden="true" className="size-4 shrink-0" />
            {t.confiance[niveau]}
          </p>
          <p className="text-sm text-encre-douce">{t.confianceDetail[niveau]}</p>
        </>
      );
    }
  }
}

/** « Commissariat central de Cotonou » → « commissariat central de Cotonou » (milieu de phrase). */
const minusculeInitiale = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
