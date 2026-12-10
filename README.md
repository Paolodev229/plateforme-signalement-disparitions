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
| `npm run photos:demo` | Prépare les portraits de démonstration (originaux dans `demo-photos/`, non commités) en JPEG et WebP de moins de 40 Ko |
| `npm run db:seed-photo` | Envoie ces portraits dans le stockage « avis » du projet « dev » |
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

Une question par écran, retour possible avec le bouton « Retour » du téléphone. Les réponses, la photo et le message vocal sont gardés dans le téléphone (localStorage et IndexedDB) jusqu'à la fin : une page rechargée reprend où on en était. La photo vient en premier ; elle est réduite à 1280 px et compressée en JPEG dans le navigateur, qui signale (sans bloquer) une photo floue ou trop sombre. À la publication, le navigateur envoie aussi deux versions WebP (480 px pour la fiche, 240 px pour les cartes) ; sans photo, l'avis porte la mention « Photo à ajouter » ; le message vocal est enregistré en Opus (Android) ou AAC (iPhone), 2 minutes au maximum.

À la fin, le déclarant confirme son numéro par un code SMS (Supabase Auth), puis la photo et le message vocal sont envoyés dans le stockage `avis` et l'avis est publié par la fonction `publier_avis` (3 avis au maximum par numéro et par jour, paramètre `limite_avis_par_jour`).

**SMS en développement** : aucun SMS réel n'est envoyé. Supabase Auth passe par la fonction `public.envoyer_sms` (« Send SMS hook », migration `envoi_sms`), qui refuse pour l'instant tout numéro réel. Utilisez les numéros de test déclarés dans `supabase/config.jsonc` (`auth.sms.test_otp`) : `01 00 00 00 01`, `01 00 00 00 02` ou `01 00 00 00 03`, code `123456`. Après une modification de ce fichier : `npx supabase config diff` puis `npx supabase config push`.

Pour brancher un vrai fournisseur (Twilio ou un agrégateur local), seul le point d'envoi change : remplacer la fonction `envoyer_sms` ou pointer le hook vers une route HTTP. Les numéros de test devront être retirés du projet « prod ».

## Témoins, signalements et « Mes avis »

- `/a/BJ-0418/information` : un témoin écrit ou enregistre un message, indique le lieu, accepte ou non d'être rappelé (non par défaut), puis confirme son numéro par SMS. L'information n'est jamais affichée sur l'avis.
- `/a/BJ-0418/signaler` : faux avis, demande d'argent, harcèlement ou autre, avec une explication facultative ; numéro confirmé par SMS ; un seul signalement par personne et par avis.
- `/mes-avis` : le déclarant confirme son numéro, voit ses avis et les informations reçues (marquées lues à l'ouverture, numéro du témoin seulement s'il a accepté, consultation journalisée), ajoute la photo d'un avis publié sans photo, demande la vérification à un commissariat, marque la personne retrouvée.
- Limites par jour : `limite_informations_par_jour` (10) et `limite_signalements_par_jour` (5) dans `parametres`.

## Espaces internes (modération, commissariat)

- `/moderation` (rôles `moderateur` et `admin`) : signalements en attente regroupés par avis, numéro du déclarant à la demande (consultation journalisée), décision pour tous les signalements de l'avis : garder en ligne, retirer (motif obligatoire), transmettre à l'INF, avec blocage du déclarant si besoin. Onglet « Avis retirés » avec remise en ligne ; les photos archivées s'affichent par adresse signée.
- `/commissariat` (rôle `commissariat`) : demandes de vérification adressées à ce commissariat, numéro du déclarant, quatre contrôles à cocher puis « Valider (badge Vérifié) », ou refus avec motif (l'avis revient à son niveau d'avant la demande).
- Comptes de démonstration (« dev ») : `01 00 00 00 04` modérateur, `01 00 00 00 05` commissariat central de Parakou, code `123456`. Le rôle se donne avec `supabase/demo/equipe.sql` après une première connexion.
- Les écrans ne sont qu'un confort : chaque lecture et chaque action est vérifiée par la base (RLS et fonctions RPC, testées dans `supabase/tests/acces.sql`).

## Tâche des fichiers (archives, photos des personnes retrouvées)

La base met en file les déplacements de fichiers (`taches_fichiers`) : avis retiré → photo et vocal vers le stockage privé `archives` ; avis remis en ligne → retour ; 7 jours après « retrouvé » → photo publique archivée. Rien n'est supprimé.

- Toutes les 10 minutes, `pg_cron` lance `prive.lancer_taches_fichiers()`, qui appelle la fonction Supabase `taches-fichiers` (`supabase/functions/taches-fichiers`) s'il y a du travail. La fonction utilise la clé de service, qui ne quitte jamais Supabase ; elle n'a que les droits nécessaires (lecture de la file et des chemins, écriture du résultat).
- Mise en place, une fois par projet (déjà faite sur « dev ») :
  1. `npx supabase functions deploy taches-fichiers --no-verify-jwt`
  2. Générer un secret (`openssl rand -hex 32`) et le donner à la fonction : `npx supabase secrets set TACHES_FICHIERS_SECRET=…`
  3. Le mettre aussi dans Vault avec l'adresse de la fonction (éditeur SQL) : `select vault.create_secret('<secret>', 'taches_fichiers_secret'); select vault.create_secret('https://<projet>.supabase.co/functions/v1/taches-fichiers', 'taches_fichiers_url');`
- Sans ces deux secrets dans Vault, la tâche planifiée ne fait rien. Une tâche en échec est retentée (5 fois au plus) ; l'erreur est notée dans `taches_fichiers.erreur`.

## Connexion par e-mail (en attendant WhatsApp)

`NEXT_PUBLIC_CONNEXION=email` remplace le code SMS par un code reçu par e-mail ; le numéro de téléphone reste demandé comme contact (déclarant, témoin qui accepte d'être rappelé). Pour l'essayer en local : configuration « dev-email » de `.claude/launch.json` (port 3002).

Pré-requis côté Supabase (projet « prod ») :

1. Créer un compte SMTP gratuit (Brevo ou Resend), vérifier le domaine d'envoi (`noviaagency.net`).
2. Authentication > SMTP : saisir les identifiants. Authentication > Email : longueur du code 6, durée 600 s.
3. Modèles « Confirm signup » et « Magic link » : sujet `Votre code : {{ .Token }}`, contenu de `supabase/templates/code.html`.

## Mesure d'audience (PostHog)

Côté serveur uniquement (`src/lib/mesure.ts`) : aucun cookie, aucun script dans le navigateur, adresse IP jamais transmise. Événements : `$pageview`, `avis_publie`, `partage_whatsapp` (par source : accueil, fiche, confirmation, mes-avis). Activer en renseignant `NEXT_PUBLIC_POSTHOG_KEY` (projet PostHog hébergé en UE) ; `MESURE_SEL` (facultatif) rend l'empreinte du jour impossible à recalculer.

## Mise en production

- Variables Vercel (Production) : `NEXT_PUBLIC_SUPABASE_URL` et `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` du projet « prod », `NEXT_PUBLIC_SITE_URL=https://alertesbj.noviaagency.net`, `SITE_INDEXABLE=1`, `NEXT_PUBLIC_CONNEXION=email`, `NEXT_PUBLIC_POSTHOG_KEY`. Jamais `SUPABASE_SECRET_KEY`.
- Domaine : ajouter `alertesbj.noviaagency.net` au projet Vercel, puis chez l'hébergeur DNS de `noviaagency.net` un enregistrement `CNAME alertesbj → cname.vercel-dns.com`.
- Supabase « prod » : migrations avec `npx supabase db push --remote=knsztowskcavsuxobfhb` ; Authentication > URL Configuration : Site URL = l'adresse ci-dessus.

## Budget de poids (3G)

L'accueil et les fiches doivent rester sous 200 Ko au premier chargement (hors photo). Le JavaScript du formulaire, de l'enregistrement audio et de la compression photo (étapes 5 à 7) ne doit être importé que par les pages qui s'en servent (`/signaler`, `/a/[code]/information`, « Mes avis »), jamais par la mise en page commune ni par un composant des pages publiques. `npm run budget` le vérifie.

## Règles de design

La direction artistique est dans `design-v2/DESIGN.md` (maquettes dans `design-v2/maquettes/`).

- Couleurs : uniquement les tokens de `globals.css` (la palette Tailwind par défaut est désactivée). Chaque couleur du drapeau a un seul rôle.
- Texte courant à 16 px minimum ; `text-sm` (14 px) pour le secondaire, `text-xs` (12 px) seulement pour la barre du bas. Boutons de 48 px minimum (`min-h-tap`), 56 px pour les boutons principaux (`min-h-bouton`), 72 px pour les choix de réponse (`min-h-choix`).
- Chaque bouton a une icône **et** un mot (`ActionLink` et `Bouton` l'imposent).
- Pas de dégradés, pas d'emoji ; une seule ombre légère (barre du bas).
