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

// Couleurs de la direction artistique 2 (design-v2/DESIGN.md).
const C = {
  fond: "#fff8f1",
  surface: "#ffffff",
  encre: "#111111",
  encreDouce: "#3d3934",
  gris: "#6b655e",
  rouge: "#d50f27",
  rougeTeinte: "#fde6e9",
  vert: "#008751",
  jaune: "#fcd116",
  peche: "#ffd9c9",
  pecheFonce: "#f2b49c",
};

const polices = () => {
  const dossier = join(process.cwd(), "src/og/polices");
  return Promise.all([
    readFile(join(dossier, "atkinson-hyperlegible-latin-400-normal.woff")),
    readFile(join(dossier, "atkinson-hyperlegible-latin-700-normal.woff")),
    readFile(join(dossier, "bricolage-grotesque-latin-800-normal.woff")),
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
    { name: "Titre", data: titre, weight: 800 as const, style: "normal" as const },
  ];

  if (!avis) return null;

  const g = genre(avis.sexe);
  const retrouve = avis.statut === "retrouve";
  const couleur = retrouve ? C.vert : C.rouge;
  const nom = avis.nom_affiche!;
  const image = await photo(avis.photo_path);
  const dateTexte = retrouve
    ? format(t.apercu.retrouveLe[g], { date: dateCourte(avis.retrouve_le!, locale) })
    : format(t.apercu.disparuLe[g], { date: dateCourte(avis.disparu_le!, locale) });
  const tailleNom = nom.length > 12 ? 60 : 76;
  const trait = (fond: string) => <div style={{ display: "flex", width: 66, height: 15, borderRadius: 999, background: fond }} />;

  return new ImageResponse(
    (
      <div style={{ display: "flex", width: "100%", height: "100%", padding: 40, gap: 48, background: C.fond, color: C.encre, fontFamily: "Texte" }}>
        {/* Photo d'abord, en grand, coins arrondis ; « Exemple fictif » par-dessus pour la démonstration */}
        <div style={{ display: "flex", position: "relative", flexShrink: 0 }}>
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element -- image générée, pas une page web
          <img src={image} width={440} height={550} alt="" style={{ width: 440, height: 550, objectFit: "cover", borderRadius: 40 }} />
        ) : (
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-end", width: 440, height: 550, borderRadius: 40, background: C.peche, overflow: "hidden" }}>
            <svg width="360" height="414" viewBox="0 0 80 92">
              <circle cx="40" cy="34" r="18" fill={C.pecheFonce} />
              <path d="M6 92c2-20 16-32 34-32s32 12 34 32z" fill={C.pecheFonce} />
            </svg>
          </div>
        )}
        {avis.fictif && (
          <div style={{ display: "flex", position: "absolute", top: 24, left: 24, padding: "8px 22px", borderRadius: 999, background: C.jaune, color: C.encre, fontSize: 28, fontWeight: 700, letterSpacing: 1 }}>
            {t.apercu.fictif}
          </div>
        )}
        </div>

        <div style={{ display: "flex", flexDirection: "column", flex: 1, paddingTop: 8 }}>
          {/* Signature drapeau : vert, jaune, rouge */}
          <div style={{ display: "flex", gap: 12 }}>
            {trait(C.vert)}
            {trait(C.jaune)}
            {trait(C.rouge)}
          </div>

          <div style={{ display: "flex", flexShrink: 0, alignItems: "center", gap: 18, marginTop: 22 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 14, padding: "8px 24px", borderRadius: 999, background: couleur, color: C.surface, fontSize: 30, fontWeight: 700, letterSpacing: 2 }}>
              <div style={{ display: "flex", width: 16, height: 16, borderRadius: 999, background: C.surface }} />
              {t.statut[retrouve ? "retrouve" : "recherche"][g].toUpperCase()}
            </div>
            <div style={{ display: "flex", fontSize: 30, color: C.gris }}>{avis.code}</div>
          </div>

          <div style={{ display: "flex", flexShrink: 0, marginTop: 18, fontFamily: "Titre", fontSize: tailleNom, fontWeight: 800, lineHeight: 1.02, letterSpacing: -1.5 }}>{nom}</div>
          <div style={{ display: "flex", flexShrink: 0, marginTop: 8, fontSize: 34, color: C.encreDouce }}>{agePersonne(t, avis.age, avis.sexe)}</div>

          <div style={{ display: "flex", flexShrink: 0, flexDirection: "column", gap: 2, marginTop: 18, padding: "16px 24px", borderRadius: 28, background: C.surface, fontSize: 28 }}>
            <div style={{ display: "flex", fontWeight: 700 }}>{avis.lieu_texte}</div>
            <div style={{ display: "flex", color: C.encreDouce }}>{`${avis.commune_nom}, ${avis.departement_nom}`}</div>
            <div style={{ display: "flex", color: C.encreDouce }}>{dateTexte}</div>
          </div>

          <div style={{ display: "flex", flexShrink: 0, flexDirection: "column", alignItems: "flex-start", gap: 12, marginTop: "auto" }}>
            {avis.confiance === "verifie_police" && (
              <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 20px", borderRadius: 999, background: C.encre, color: C.surface, fontSize: 26, fontWeight: 700, whiteSpace: "nowrap" }}>
                <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke={C.jaune} strokeWidth="3"><path d="M20 6L9 17l-5-5" /></svg>
                {t.confiance.verifie_police}
              </div>
            )}
            {!retrouve && <div style={{ display: "flex", fontSize: 30, fontWeight: 700, color: C.rouge }}>{t.apercu.appel[g]}</div>}
          </div>
        </div>
      </div>
    ),
    { ...size, fonts },
  );
}
