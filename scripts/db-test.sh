#!/bin/sh
# Lance les tests d'accès sur le projet Supabase lié, dans une transaction annulée.
set -e
cd "$(dirname "$0")/.."
FICHIER="$(mktemp -t disparus-tests).sql"
{ echo "begin;"; cat supabase/tests/acces.sql; echo "rollback;"; } > "$FICHIER"
npx supabase db query --remote -o json -f "$FICHIER" | node -e '
let s = ""; process.stdin.on("data", (d) => (s += d)).on("end", () => {
  const r = JSON.parse(s).rows[0];
  console.log(`Tests d’accès : ${r.reussis} / ${r.total} réussis`);
  for (const e of r.echecs) console.log(`ÉCHEC #${e.n} [${e.acteur}] ${e.test} : attendu ${e.attendu}, obtenu ${e.obtenu}`);
  process.exit(r.reussis === r.total ? 0 : 1);
});'
rm -f "$FICHIER"
