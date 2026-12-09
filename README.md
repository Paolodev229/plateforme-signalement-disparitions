# Plateforme citoyenne de signalement des disparitions

Plateforme pour signaler rapidement une personne disparue au Bénin, partager l'avis
(WhatsApp en tête), recevoir les informations des témoins et clore l'avis quand la
personne est retrouvée.

Le cahier des charges complet et les décisions prises sont dans [CLAUDE.md](CLAUDE.md).

## Prérequis

- Node.js 20.9 ou plus récent (développé avec Node 26)
- npm
- Un projet Supabase hébergé « dev » (pas d'instance locale)

## Lancer en local

```bash
npm install
cp .env.example .env.local   # puis remplir les valeurs
npm run dev
```

Ouvrir http://localhost:3000.

## Base de données (Supabase)

Le dossier `supabase/` contient tout ce qui définit la base :

| Fichier | Contenu |
| --- | --- |
| `migrations/*_schema.sql` | Tables, types, déclencheurs |
| `migrations/*_acces.sql` | Row Level Security, droits par colonne, fonctions d'action |
| `migrations/*_stockage.sql` | Espaces de stockage des photos et messages vocaux |
| `migrations/*_referentiel_communes.sql` | 12 départements et 77 communes |
| `seed.sql` | Données de démonstration (**projet dev uniquement**) |
| `tests/acces.sql` | Tests des règles d'accès, rôle par rôle |

Première installation sur un nouveau projet Supabase :

```bash
npx supabase login
npx supabase link --project-ref <identifiant-du-projet>
npm run db:push        # applique les migrations
npm run db:seed        # charge la démonstration (jamais en production)
npm run db:test        # vérifie les règles d'accès (rien n'est enregistré)
npm run db:verifier-api  # vérifie ce que voit un visiteur anonyme par l'API
```

Pour modifier la base : créer une nouvelle migration (`npx supabase migration new nom`),
ne jamais modifier une migration déjà appliquée, puis `npm run db:push`,
`npm run db:types` et `npm run db:test`.

Comptes de démonstration : voir l'en-tête de `supabase/seed.sql`. Pour les utiliser
pour se connecter (étape 6), ajouter leur numéro comme numéro de test dans
Supabase (Authentication > Sign In / Providers > Phone). Pour tester comme sur un téléphone, utiliser les outils
de développement du navigateur : largeur **360 px** et réseau **3G lente**.

## Commandes

| Commande | Rôle |
| --- | --- |
| `npm run dev` | Serveur de développement |
| `npm run build` | Construction de production |
| `npm start` | Lance la version construite |
| `npm run lint` | Vérification du code |
| `npm run db:push` | Applique les nouvelles migrations au projet Supabase lié |
| `npm run db:seed` | Recharge les données de démonstration (dev uniquement) |
| `npm run db:test` | Tests des règles d'accès (transaction annulée) |
| `npm run db:types` | Régénère les types TypeScript de la base |
| `npm run db:verifier-api` | Vérifie l'API vue par un visiteur anonyme |
| `npm run test:regles` | Teste les règles du formulaire (téléphone, âge, dates) |
| `npm run budget` | Après `npm run build && npm start` : vérifie que l'accueil et les fiches restent sous 200 Ko (hors photos) |
| `node scripts/generer-icones.mjs` | Régénère les icônes à partir de `scripts/icone.svg` |

## Organisation du code

```
src/
  app/
    [lang]/          pages (la langue est ajoutée en interne, jamais dans l'adresse)
    apercu/          image d'aperçu de partage d'un avis : /apercu/BJ-0418.png
    global-not-found.tsx  page 404 (avis retiré ou inconnu, adresse sans page)
    fonts/           polices hébergées localement (licence SIL OFL)
    globals.css      tokens de design (couleurs, tailles, cibles tactiles)
    manifest.ts      manifeste de l'application installable (PWA)
  components/        éléments d'interface (boutons, badges…)
  og/                affiche d'aperçu (WhatsApp, Facebook) et ses polices WOFF
  lib/supabase/      clients Supabase : public (pages publiques), server (personne
                     connectée), browser, admin (clé secrète, serveur uniquement), types
  i18n/
    messages/        fichiers de langue : fr.json (référence), fon.json, yo.json
    config.ts        langues disponibles et langues activées
  proxy.ts           choix de la langue, réécriture des adresses, 404 des avis absents
```

## Traductions

Tous les textes affichés sont dans `src/i18n/messages/fr.json`. Pour le fon ou le
yoruba, remplir `fon.json` ou `yo.json` avec les mêmes clés : toute clé absente est
affichée en français. Quand une langue est prête, l'ajouter à `ACTIVE_LOCALES` dans
`src/i18n/config.ts`.

## Formulaire de déclaration (`/signaler`)

Une question par écran, retour possible avec le bouton « Retour » du téléphone. Les réponses, la photo et le message vocal sont gardés dans le téléphone (localStorage et IndexedDB) jusqu'à la fin : une page rechargée reprend où on en était. La photo est réduite à 1080 px et compressée en JPEG dans le navigateur ; le message vocal est enregistré en Opus (Android) ou AAC (iPhone), 2 minutes au maximum.

Jusqu'à l'étape 6, aucun SMS n'est envoyé et rien n'est publié : le code de test est `123456`.

## Budget de poids (3G)

L'accueil et les fiches doivent rester sous 200 Ko au premier chargement (hors photo). Le JavaScript du formulaire, de l'enregistrement audio et de la compression photo (étapes 5 à 7) ne doit être importé que par les pages qui s'en servent (`/signaler`, `/a/[code]/information`, « Mes avis »), jamais par la mise en page commune ni par un composant des pages publiques. `npm run budget` le vérifie.

## Règles de design

- Couleurs : uniquement celles définies dans `globals.css` (la palette Tailwind par
  défaut est désactivée). Texte à 16 px minimum, boutons de 48 px de haut minimum
  (`min-h-tap`).
- Chaque bouton a une icône **et** un mot (`ActionLink` et `Badge` l'imposent).
- Pas de dégradés, pas d'ombres, pas d'emoji.
