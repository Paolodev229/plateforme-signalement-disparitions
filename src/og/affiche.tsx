import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { DEFAULT_LOCALE, type Locale } from "@/i18n/config";
import { format, getDictionary } from "@/i18n/get-dictionary";
import { avisParCode, urlMedia } from "@/lib/avis";
import { agePersonne, dateCourte, genre } from "@/lib/format";

/**
 * Image d'aperçu d'un avis pour WhatsApp et Facebook : une affiche « avis de recherche »
 * (bandeau de statut, photo, nom, âge, lieu, date), aux couleurs et polices du site.
 * Les polices sont en WOFF (le générateur d'images ne lit pas le WOFF2).
 */
export const TAILLE_APERCU = { width: 1200, height: 630 };
const size = TAILLE_APERCU;

const C = {
  papier: "#f6f5f2",
  blanc: "#ffffff",
  encre: "#16181d",
  encreDouce: "#4a4f57",
  trait: "#cfccc4",
  alerte: "#c2410c",
  retrouve: "#15803d",
  police: "#1d4ed8",
};

const polices = () => {
  const dossier = join(process.cwd(), "src/og/polices");
  return Promise.all([
    readFile(join(dossier, "atkinson-hyperlegible-latin-400-normal.woff")),
    readFile(join(dossier, "atkinson-hyperlegible-latin-700-normal.woff")),
    readFile(join(dossier, "space-grotesk-latin-700-normal.woff")),
  ]);
};

/** Photo en data URL ; null si absente ou injoignable (l'affiche reste lisible sans). */
async function photo(chemin: string | null) {
  if (!chemin) return null;
  try {
    const reponse = await fetch(urlMedia(chemin), { signal: AbortSignal.timeout(4000) });
    if (!reponse.ok) return null;
    const type = reponse.headers.get("content-type") ?? "image/jpeg";
    if (!/^image\/(jpeg|png)$/.test(type)) return null;
    return `data:${type};base64,${Buffer.from(await reponse.arrayBuffer()).toString("base64")}`;
  } catch {
    return null;
  }
}

/** Affiche d'un avis (1200 × 630), ou null si l'avis n'est pas en ligne. */
export async function afficheAvis(code: string, locale: Locale = DEFAULT_LOCALE) {
  const [t, avis, [texte, texteGras, titre]] = await Promise.all([getDictionary(locale), avisParCode(code), polices()]);
  const fonts = [
    { name: "Texte", data: texte, weight: 400 as const, style: "normal" as const },
    { name: "Texte", data: texteGras, weight: 700 as const, style: "normal" as const },
    { name: "Titre", data: titre, weight: 700 as const, style: "normal" as const },
  ];

  if (!avis) return null;

  const g = genre(avis.sexe);
  const retrouve = avis.statut === "retrouve";
  const couleur = retrouve ? C.retrouve : C.alerte;
  const nom = avis.nom_affiche!;
  const image = await photo(avis.photo_path);
  const dateTexte = retrouve
    ? format(t.apercu.retrouveLe[g], { date: dateCourte(avis.retrouve_le!, locale) })
    : format(t.apercu.disparuLe[g], { date: dateCourte(avis.disparu_le!, locale) });
  const tailleNom = nom.length > 16 ? 62 : 76;

  return new ImageResponse(
    (
      <div style={{ display: "flex", flexDirection: "column", width: "100%", height: "100%", background: C.papier, color: C.encre, fontFamily: "Texte" }}>
        {/* Bandeau de statut, comme sur une affiche imprimée */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", height: 104, padding: "0 48px", background: couleur, color: C.blanc }}>
          <div style={{ display: "flex", fontFamily: "Titre", fontSize: 60, fontWeight: 700, letterSpacing: 2 }}>
            {t.statut[retrouve ? "retrouve" : "recherche"][g].toUpperCase()}
          </div>
          <div style={{ display: "flex", fontFamily: "Titre", fontSize: 40, fontWeight: 700 }}>{avis.code}</div>
        </div>

        <div style={{ display: "flex", flex: 1, padding: "36px 48px", gap: 44 }}>
          {image ? (
            // eslint-disable-next-line @next/next/no-img-element -- image générée, pas une page web
            <img src={image} width={360} height={450} alt="" style={{ width: 360, height: 450, objectFit: "cover", border: `4px solid ${C.encre}` }} />
          ) : (
            <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 360, height: 450, border: `4px solid ${C.trait}`, background: C.blanc, color: C.encreDouce, fontSize: 34, fontWeight: 700 }}>
              {t.fiche.pasDePhoto}
            </div>
          )}

          <div style={{ display: "flex", flexDirection: "column", flex: 1, gap: 28 }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <div style={{ display: "flex", fontFamily: "Titre", fontSize: tailleNom, fontWeight: 700, lineHeight: 1.05 }}>{nom}</div>
              <div style={{ display: "flex", fontSize: 40 }}>{agePersonne(t, avis.age, avis.sexe)}</div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 34 }}>
              <div style={{ display: "flex", fontWeight: 700 }}>{avis.lieu_texte}</div>
              <div style={{ display: "flex" }}>{`${avis.commune_nom}, ${avis.departement_nom}`}</div>
              <div style={{ display: "flex" }}>{dateTexte}</div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 12, marginTop: "auto" }}>
              {avis.confiance === "verifie_police" && (
                <div style={{ display: "flex", padding: "6px 14px", border: `3px solid ${C.police}`, color: C.police, fontSize: 26, fontWeight: 700, whiteSpace: "nowrap" }}>
                  {t.confiance.verifie_police}
                </div>
              )}
              {!retrouve && <div style={{ display: "flex", fontSize: 30, fontWeight: 700, color: C.alerte }}>{t.apercu.appel[g]}</div>}
            </div>
          </div>
        </div>
      </div>
    ),
    { ...size, fonts },
  );
}
