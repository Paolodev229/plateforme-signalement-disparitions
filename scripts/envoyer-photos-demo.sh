#!/bin/sh
# Envoie les photos de démonstration (supabase/demo/fictif-*) dans le stockage « avis »
# du projet Supabase lié (« dev » uniquement : jamais de données de démo en production).
set -e
DOSSIER="de000000-0000-4000-8000-000000000001/demo"
for f in supabase/demo/fictif-*; do
  case "$f" in
    *.webp) type=image/webp ;;
    *) type=image/jpeg ;;
  esac
  npx supabase storage cp "$f" "ss:///avis/$DOSSIER/$(basename "$f")" \
    --content-type "$type" --cache-control "max-age=31536000" --remote --experimental
done
