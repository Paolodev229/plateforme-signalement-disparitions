// Contrôle du budget de poids des pages publiques (hors photos).
// Usage : npm run build && npm start, puis dans un autre terminal : npm run budget
// Adresse testée : http://localhost:3000, ou BUDGET_URL=https://… npm run budget
//
// Compte ce qu'un téléphone télécharge au premier chargement : HTML, CSS et JavaScript
// compressés en Brotli (comme sur Vercel), polices (déjà compressées).
import zlib from "node:zlib";

const BASE = (process.env.BUDGET_URL ?? "http://localhost:3000").replace(/\/$/, "");
const BUDGET_KO = 200;

const brotli = (buf) =>
  zlib.brotliCompressSync(buf, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11 } }).length;

async function telecharger(chemin) {
  const reponse = await fetch(new URL(chemin, BASE), {
    headers: { "accept-encoding": "identity", accept: "text/html", "user-agent": "Mozilla/5.0 (Linux; Android 10) Mobile" },
  });
  if (!reponse.ok) throw new Error(`${chemin} : HTTP ${reponse.status}`);
  return Buffer.from(await reponse.arrayBuffer());
}

const uniques = (liste) => [...new Set(liste)];
const ressources = (html, motif) => uniques([...html.matchAll(motif)].map((m) => m[1].replace(/&amp;/g, "&")));

async function mesurer(chemin) {
  const html = await telecharger(chemin);
  const texte = html.toString("utf8");
  // Les scripts « noModule » (anciens navigateurs) ne sont pas téléchargés par les téléphones actuels.
  const js = uniques(
    [...texte.matchAll(/<script([^>]+)>/g)]
      .filter((m) => !/\bnoModule\b/i.test(m[1]))
      .map((m) => /src="([^"]+\.js)"/.exec(m[1])?.[1])
      .filter(Boolean),
  );
  const css = ressources(texte, /<link[^>]+href="([^"]+\.css)"/g);
  let polices = ressources(texte, /<link[^>]+href="([^"]+\.woff2)"/g);

  const t = { html: brotli(html), js: 0, css: 0, polices: 0 };
  for (const f of js) t.js += brotli(await telecharger(f));
  for (const f of css) {
    const contenu = await telecharger(f);
    t.css += brotli(contenu);
    const urlCss = new URL(f, BASE);
    // Une police limitée à d'autres alphabets (unicode-range sans le latin de base, ex. les
    // lettres yoruba et fon) n'est téléchargée que si la page en contient : on ne la compte pas.
    const blocs = contenu.toString("utf8").match(/@font-face\s*{[^}]*}/g) ?? [];
    const utiles = blocs.filter((b) => !/unicode-range/.test(b) || /U\+0+-/i.test(b)).join("\n");
    polices = polices.concat(
      ressources(utiles, /url\(["']?([^)"']+\.woff2)["']?\)/g).map((r) => new URL(r, urlCss).pathname),
    );
  }
  for (const f of uniques(polices)) t.polices += (await telecharger(f)).length;
  return { chemin, ...t, total: t.html + t.js + t.css + t.polices, fichiersJs: js.length };
}

const accueil = (await telecharger("/")).toString("utf8");
const code = /href="\/a\/(BJ-\d+)"/.exec(accueil)?.[1];
// /signaler : le formulaire (étape 5) ; la photo et le micro sont chargés à la demande, en plus.
const pages = [
  "/",
  "/?statut=retrouve",
  ...(code ? [`/a/${code}`, `/a/${code}/information`, `/a/${code}/signaler`] : []),
  "/signaler",
  "/mes-avis",
  "/moderation",
  "/commissariat",
];

const ko = (n) => (n / 1024).toFixed(1).padStart(6);
let depasse = false;
console.log(`Budget : ${BUDGET_KO} Ko par page (hors photos) — ${BASE}\n`);
console.log("page                       HTML     JS    CSS  polices   TOTAL");
for (const p of pages) {
  const m = await mesurer(p);
  const ok = m.total <= BUDGET_KO * 1024;
  depasse ||= !ok;
  console.log(
    `${p.padEnd(22)} ${ko(m.html)} ${ko(m.js)} ${ko(m.css)} ${ko(m.polices)}  ${ko(m.total)} Ko  ${ok ? "OK" : "DÉPASSÉ"}`,
  );
}
if (!code) console.log("\n(aucun avis trouvé sur l'accueil : fiche non mesurée)");
process.exit(depasse ? 1 : 0);
