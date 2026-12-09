// Tests des règles du formulaire (téléphone, âge, dates). Lancer : npm run test:regles

import { normaliserTelephone as n, verifierDate, verifierHeure, jourBenin, instantDisparition, verifierAge } from "../src/lib/declaration.ts";
const cas: [string, unknown, unknown][] = [
  ["01 97 12 34 56", n("01 97 12 34 56"), "+2290197123456"],
  ["97123456 (ancien)", n("97123456"), "+2290197123456"],
  ["+229 01 97 12 34 56", n("+229 01 97 12 34 56"), "+2290197123456"],
  ["00229 97 12 34 56", n("00229 97 12 34 56"), "+2290197123456"],
  ["229 0197123456", n("229 0197123456"), "+2290197123456"],
  ["02 97 12 34 56", n("02 97 12 34 56"), null],
  ["971234 (court)", n("971234"), null],
  ["lettres", n("01 9a 12 34 56"), null],
  ["âge 120", JSON.stringify(verifierAge("120")), '{"age":120}'],
  ["âge 121", JSON.stringify(verifierAge("121")), '{"erreur":"ageInvalide"}'],
  ["date demain", verifierDate(jourBenin(1)), "dateFuture"],
  ["date aujourd'hui", verifierDate(jourBenin(0)), null],
  ["heure dans 3 h", verifierHeure(jourBenin(0, Date.now() + 3 * 3600e3), new Date(Date.now() + 3600e3 + 3 * 3600e3).toISOString().slice(11, 16)), "heureFuture"],
  ["heure Bénin 17:30 → UTC", instantDisparition("2026-12-08", "17:30"), "2026-12-08T16:30:00.000Z"],
];
let ok = 0;
for (const [nom, obtenu, attendu] of cas) {
  const bon = obtenu === attendu;
  ok += +bon;
  if (!bon) console.log("ÉCHEC", nom, obtenu, "≠", attendu);
}
console.log(`Règles du formulaire : ${ok} / ${cas.length} réussies`);
if (ok !== cas.length) process.exit(1);
