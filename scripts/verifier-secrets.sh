#!/bin/sh
# Refuse un commit qui contiendrait un fichier d'environnement ou une clé secrète.
# Installé comme crochet git par : npm run hooks
fichiers=$(git diff --cached --name-only --diff-filter=ACMR)
erreur=0
for f in $fichiers; do
  case "$(basename "$f")" in
    .env.example) ;;
    .env|.env.*) echo "Refusé : $f est un fichier d'environnement (ne jamais le commiter)."; erreur=1 ;;
  esac
done
# Clés Supabase secrètes, clés de service, jetons Twilio / PostHog personnels.
if git diff --cached -U0 -- . ':(exclude)scripts/verifier-secrets.sh' | grep -E '^\+' | grep -Eq 'sb_secret_[A-Za-z0-9_-]{10,}|service_role[^\n]*eyJ[A-Za-z0-9_-]{20,}|phx_[A-Za-z0-9]{20,}|SK[0-9a-f]{32}'; then
  echo "Refusé : une clé secrète semble présente dans les modifications."
  erreur=1
fi
exit $erreur
