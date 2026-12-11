# Plateforme citoyenne de signalement des disparitions : brief de développement (MVP)

Nom du projet : « Plateforme citoyenne de signalement des disparitions » (anciennement « Disparus Bénin », nom provisoire du brief d'origine `brief-disparus-benin.md`). Plateforme pour signaler rapidement une personne disparue au Bénin, partager l'avis, recevoir des informations de témoins et clore l'avis quand la personne est retrouvée.

Références : note de concept et maquettes déjà validées (parcours, rôles, garde-fous). Ce brief les résume pour le code.

## Principes non négociables

1. **Mobile d'abord, Android bas de gamme, 3G.** Pages légères (viser moins de 200 Ko au premier chargement hors photo), aucun gros framework UI, images compressées côté client avant envoi.
2. **Pour des personnes peu à l'aise avec le numérique.**
   - Une seule question par écran dans le formulaire de déclaration, gros boutons (au moins 48 px de haut), texte de 16 px minimum.
   - Chaque bouton important a une icône ET un mot. Pas de jargon : « Publier l'avis », pas « Soumettre ».
   - Identité = numéro de téléphone + code SMS. Pas d'e-mail, pas de mot de passe.
   - Possibilité d'enregistrer un **message vocal** à la place de la description écrite (tenue, circonstances).
   - Messages d'erreur en langage simple, à côté du champ concerné.
   - Prévoir dès le départ la traduction (fichiers de langue) : français d'abord, fon et yoruba ensuite.
3. **Publication immédiate.** Un avis est en ligne dès que le numéro du déclarant est confirmé. La vérification par la police est une option qui ajoute un badge.
4. **Partage WhatsApp au cœur du produit.** Chaque avis a une URL courte et une image d'aperçu générée automatiquement (photo, nom, âge, lieu, date) pour que le lien s'affiche bien dans WhatsApp et Facebook. Bouton « Partager sur WhatsApp » bien visible.
5. **Sécurité des familles.** Le numéro du déclarant n'est jamais affiché. Les témoins écrivent via la plateforme. Avertissement « Ne payez jamais personne qui prétend avoir des nouvelles » sur chaque avis.

## Stack

- **Next.js (App Router) + TypeScript**, rendu serveur pour les pages publiques (rapides et bien partagées), installable en **PWA**.
- **Tailwind CSS** avec des tokens de design maison (voir Design). Pas de bibliothèque de composants générique type template.
- **Supabase** : Postgres, authentification par SMS (OTP), stockage des photos et audios, Row Level Security sur toutes les tables.
- **Envoi des SMS** : passer par le fournisseur configuré dans Supabase Auth (Twilio pour démarrer). Isoler l'envoi pour pouvoir changer plus tard pour un agrégateur local moins cher.
- **Images d'aperçu** : génération dynamique Open Graph via Next.js.
- **Hébergement** : Vercel pour l'application, Supabase pour les données.
- **Mesure d'audience** : outil respectueux de la vie privée (Plausible ou PostHog sans cookies).
- Plus tard, l'appli mobile se fera avec Expo (React Native) sur le même backend Supabase.

## Données (première version)

- `profiles` : id (lié à l'utilisateur Supabase), téléphone, rôle (`public`, `moderateur`, `commissariat`, `admin`), commissariat rattaché, banni (oui/non).
- `avis` : id, code court public (ex. BJ-0418), nom affiché, âge, sexe, photo, description texte, description audio, dernier lieu (texte + département + commune), date et heure de disparition, statut (`recherche`, `retrouve`, `retire`), niveau de confiance (`proche`, `confirme`, `verification_demandee`, `verifie_police`), commissariat vérificateur, déclarant, lien avec la personne, dates de création et de mise à jour.
- `informations` : id, avis, texte, audio optionnel, lieu, auteur (peut être anonyme mais avec numéro confirmé), date, lue par la famille.
- `signalements` : id, avis, motif (`faux_avis`, `harcelement`, `demande_argent`, `autre`), commentaire, auteur, statut de traitement.
- `journal` : qui a fait quoi sur un avis (publication, vérification, retrait, retrouvé), pour la traçabilité.

Règles d'accès : le public lit les avis `recherche` et `retrouve` (sans données privées) ; seul le déclarant modifie son avis ; seuls modérateurs et admins retirent un avis ou bannissent ; un commissariat ne vérifie que les avis qui le lui demandent.

## Écrans du MVP

Public (mobile d'abord) :
1. Accueil : liste des avis en cours, filtre Recherchés / Retrouvés, recherche par nom ou commune, gros bouton « Signaler une disparition ».
2. Fiche d'un avis : photo, infos, niveau de confiance, avertissement anti-arnaque, boutons « J'ai une information », « Partager sur WhatsApp », lien « Signaler cet avis ».
3. Déclaration en plusieurs petites étapes : la personne (nom, âge, sexe), la photo, le dernier lieu et l'heure, la description (texte ou vocal), votre lien avec elle, votre numéro, le code SMS, la confirmation avec le lien à partager.
4. « Mes avis » : le déclarant voit les informations reçues, demande la vérification police, marque la personne comme retrouvée.
5. Envoi d'une information par un témoin (texte ou vocal), avec confirmation.

Espaces internes (peuvent être plus classiques, ordinateur et mobile) :
6. Modération : file des signalements, retirer et bannir, garder en ligne, transmettre à l'INF.
7. Commissariat : demandes de vérification de sa zone, cases de contrôle, bouton « Valider (badge Vérifié) ».

## Design

La direction artistique est décrite dans **`design-v2/DESIGN.md`** (direction 2 : chaleureuse, photo d'abord, couleurs du Bénin), avec les maquettes de référence dans `design-v2/maquettes/`. Ce fichier remplace l'ancienne partie Design (affiche orange, Space Grotesk). Les tokens correspondants sont dans `src/app/globals.css` ; les titres utilisent Bricolage Grotesque 800 seule, le texte Atkinson Hyperlegible.

## Façon de travailler

1. Commencer par initialiser le projet, le schéma Supabase (migrations SQL versionnées) et les règles d'accès.
2. Construire d'abord le parcours public complet avec des données de démonstration, puis l'authentification par SMS, puis les espaces internes.
3. Fichier `.env.example` documenté, README avec les étapes pour lancer en local.
4. Tester chaque écran à 360 px de large et en réseau ralenti (3G) dans le navigateur.
5. Me montrer chaque étape terminée avant de passer à la suivante.

## Hors périmètre du MVP

Alertes SMS de masse par zone, flux pour les télévisions et radios, appli sur les stores, statistiques publiques. On les prévoit dans le modèle de données sans les construire.

## Décisions validées (7 décembre 2026)

- **Supabase** : pas d'instance locale. Développement sur un projet hébergé « dev » ; un projet « prod » séparé est créé à l'étape 9.
- **SMS** : numéros de test Supabase jusqu'à l'étape 6, puis Twilio.
- **Mesure d'audience** : PostHog, sans cookies.
- **Pause test utilisateur** après l'étape 5 (formulaire de déclaration) : préparer une version accessible depuis un vrai téléphone.
- **Limites anti-abus** par numéro et par jour sur les avis, les informations et les signalements (étapes 6 et 7).

## Décisions validées (9 décembre 2026, fin d'étape 2)

- **Niveaux de confiance** : un nouvel avis est au niveau `proche`, affiché « Signalé par un proche ». `confirme` est réservé à une confirmation par une deuxième personne (fonction à construire plus tard). Si la police refuse une vérification, l'avis revient au niveau qu'il avait avant la demande.
- **Témoins** : anonymes par défaut. Case « J'accepte que la famille me rappelle », non cochée par défaut (`informations.rappel_accepte`). La famille obtient alors le numéro par `telephone_temoin()`, et chaque consultation est journalisée.
- **Fichiers** : au retrait d'un avis, la photo et l'audio vont dans le stockage privé `archives` (lisible par la modération), sans être supprimés. Pour un avis retrouvé, la photo publique est retirée après `parametres.delai_photo_retrouve_jours` (7 jours). Les déplacements sont mis en file dans `taches_fichiers` par un déclencheur ; la tâche serveur qui les exécute est à construire à l'étape 8 (clé secrète + tâche planifiée). En attendant, la vue `avis_affichage` masque déjà ces photos à l'affichage.
- **Commissariats** : la liste réelle viendra plus tard ; ceux de la démonstration sont fictifs.

## Décisions validées (9 décembre 2026, fin d'étape 3)

- **Nom** : remplacé le 9 décembre (voir ci-dessous).
- **Code 404** : un avis retiré ou inconnu renvoie un vrai 404 à tous les clients. Le proxy vérifie l'existence de l'avis avant le rendu (`src/lib/existence-avis.ts`, petit cache mémoire) et renvoie vers la page 404 globale `src/app/global-not-found.tsx`, rendue côté serveur.
- **Numéros d'urgence** (liste ARCEP, à faire confirmer par la police avant la production) : Police 117 sur chaque fiche, Brigade des mineurs 160 en plus sur les fiches de mineurs. Stockés dans `parametres` (lignes `public`), modifiables sans redéployer.
- **Budget poids** : l'accueil et les fiches restent sous 200 Ko. Le JavaScript des étapes 5 à 7 (formulaire, audio, compression photo) n'est chargé que sur ces pages : `npm run budget` le vérifie.

## Décisions validées (9 décembre 2026, fin d'étape 4)

- **Nom** : « Plateforme citoyenne de signalement des disparitions », sans le mot « Nationale » (pas de caractère officiel). Nom court « Disparitions » pour l'icône installée.
- **Git** : dépôt GitHub privé ; un commit à chaque étape validée. `.env.local` n'est jamais commité (crochet `.githooks/pre-commit`, activé par `npm run hooks`).
- **Déploiement de test** : Vercel, sur la base Supabase « dev », non indexé par les moteurs de recherche (`SITE_INDEXABLE` absent ⇒ noindex partout).
- **Rapports** en français.

## Décisions validées (9 décembre 2026, fin d'étape 5)

- **Direction artistique 2** (`design-v2/DESIGN.md`) appliquée à l'accueil, à la fiche et à l'aperçu WhatsApp ; l'étape 6 se construit dans ce style.
- **Heure de disparition** : obligatoire, pas d'option « heure inconnue ».
- **Écran d'accueil du formulaire** : le numéro de la police devient un bouton d'appel de taille moyenne (pas un lien dans le texte).

## Décisions validées (9 décembre 2026, fin d'étape 6)

- **Publication réelle** : code reçu par SMS (numéros de test en « dev »), envoi de la photo et du vocal, puis `publier_avis` ; 3 avis au maximum par numéro et par jour (`limite_avis_par_jour`).
- **Fournisseur de messages** : à choisir (WaChap, sur lequel il y a un abonnement, ou une autre solution) ; seul le point d'envoi `envoyer_sms` change.

## Choix techniques (proposés à l'étape 1)

- **URL sans préfixe de langue** (pas de `/fr/...`) pour garder des liens courts à partager. Le fichier `src/proxy.ts` réécrit en interne vers `src/app/[lang]/...` selon le cookie `langue` ; seules les langues de `ACTIVE_LOCALES` sont servies.
- **Fichiers de langue** dans `src/i18n/messages/` (`fr.json` est la référence ; `fon.json` et `yo.json` reprennent le français pour toute clé absente).
- **Tokens de design** dans `src/app/globals.css` (`@theme`) : ceux de `design-v2/DESIGN.md`. La palette par défaut de Tailwind et ses ombres sont supprimées pour qu'on ne puisse pas s'en servir par erreur ; `text-sm` (14 px) est réservé au texte secondaire et `text-xs` (12 px) aux libellés de la barre du bas.
- **Données** : `avis` ne contient que des données publiables ; le lien avec le déclarant est dans `avis_prive`. Les changements d'état (retrouvé, vérification, retrait, bannissement) passent par des fonctions RPC (`publier_avis`, `marquer_retrouve`, `demander_verification`, `valider_verification`, `refuser_verification`, `retirer_avis`, `remettre_en_ligne`, `bannir`, `traiter_signalement`) qui vérifient le rôle et écrivent le `journal`.
- **Droits** : tout est fermé par défaut (aucun droit automatique sur les nouvelles tables). Chaque nouvelle table ou fonction donne ses droits explicitement, et chaque nouvelle fonction fait `revoke … from public, anon`. Toute nouvelle règle d'accès s'accompagne de tests dans `supabase/tests/acces.sql` (`npm run db:test`).
- **Clients Supabase** : `createPublicClient` (sans cookies) pour les pages publiques, `createClient` de `server.ts` pour la personne connectée, `createAdminClient` jamais pour répondre à un visiteur.
- **Stockage** : chemins `<id utilisateur>/<id avis ou brouillon>/<fichier>` ; bucket `avis` public, bucket `informations` privé.
- **Pages publiques** : lecture via la vue `avis_affichage` et les fonctions `use cache` de `src/lib/avis.ts` (étiquette `avis`, à invalider après chaque changement d'avis). Aucun composant client sur les pages publiques tant que ce n'est pas indispensable. Photos en `<img>` simple (déjà compressées dans le navigateur), pas d'optimisation d'image Vercel.
- **Adresse d'un avis** : `/a/BJ-0418` ; le proxy redirige les références mal écrites (`/a/bj-418`) vers l'adresse canonique.
- **Aperçu de partage** : image `/apercu/BJ-0418.png` (route `src/app/apercu/[fichier]/route.tsx`, affiche dessinée dans `src/og/affiche.tsx`, polices WOFF dans `src/og/polices/`). L'adresse porte `?v=` (empreinte de ce que montre l'image) pour que WhatsApp et Facebook reprennent l'aperçu quand l'avis change. Balises `og:*` et `twitter:*` complètes dans `generateMetadata` de la fiche ; `metadataBase` = `NEXT_PUBLIC_SITE_URL`.
- **Photos** : JPEG 1280 px (aperçu WhatsApp, police) et, si le navigateur sait produire du WebP, `-480.webp` (fiche) et `-240.webp` (cartes, encarts) à côté ; `avis.photo_reduites` le note (`publier_avis` vérifie leur présence). Seule la première photo visible est chargée tout de suite. Avis de démonstration marqués `avis.fictif` (bandeau « Exemple fictif » sur la fiche et l'aperçu). Portraits de démo générés par IA, préparés par `npm run photos:demo`.
- **SMS** : Supabase Auth envoie les codes via le « Send SMS hook » `public.envoyer_sms` (seul point à changer pour Twilio ou un agrégateur local). En « dev », seuls les numéros de test de `supabase/config.jsonc` reçoivent un code (fixe). Le client Supabase du navigateur n'est chargé qu'au moment de demander le code (`src/lib/client/publication.ts`, import dynamique).
- **Limites anti-abus** : paramètres `limite_*_par_jour` dans `parametres` (avis 3, informations 10, signalements 5), vérifiés dans `publier_avis` et, pour les informations et les signalements (insérés directement sous RLS), par un déclencheur avant insertion ; jour du Bénin, verrou par utilisateur. Un seul signalement par personne et par avis.
- **Connexion par SMS partagée** : écrans `EcranTelephone` / `EcranCode` (`src/components/declaration/Connexion.tsx`) et état `useConnexion` (`connexion-etat.ts`), réutilisés par la déclaration, « J'ai une information », « Signaler cet avis » et « Mes avis ». « Mes avis » ne charge Supabase que si une session existe déjà sur le téléphone.
- **Espaces internes** : `/moderation` et `/commissariat`, composants clients dans `src/components/interne/` (porte commune `Acces` : connexion par SMS puis contrôle du rôle), fonctions navigateur dans `src/lib/client/equipe.ts`. Décision groupée par avis `traiter_signalements_avis`, numéro du déclarant `telephone_declarant` (commissariat sollicité ou modération, journalisé). Un commissariat filtre ses demandes sur son propre `commissariat_id` (les avis en recherche sont publics).
- **Tâche des fichiers** : `pg_cron` toutes les 10 minutes → `prive.lancer_taches_fichiers()` → fonction Supabase `taches-fichiers` (secret partagé dans Vault et dans les secrets de la fonction). Les fonctions Deno de `supabase/functions/` sont exclues de TypeScript et d'ESLint côté Next.
- **Next.js 16** : lire `node_modules/next/dist/docs/` avant d'utiliser une API (voir `AGENTS.md`).

## Plan d'implémentation

1. Socle du projet (Next.js, Tailwind, tokens, polices locales, traduction, PWA, `.env.example`, README).
2. Base de données Supabase (migrations, RLS, stockage, données de démo).
3. Parcours public en lecture (accueil, fiche d'un avis).
4. Partage WhatsApp (URL courte, image Open Graph).
5. Formulaire de déclaration (sans SMS). **Puis pause pour un test utilisateur réel sur téléphone.**
6. Connexion par SMS et publication, avec limites par numéro et par jour.
7. Témoins, signalements et « Mes avis », avec limites par numéro et par jour.
8. Espaces internes (modération, commissariat).
9. Finitions, PostHog, projet Supabase « prod », déploiement.

Chaque étape se termine par une démo et attend la validation avant la suivante.

## Décisions validées (10 décembre 2026, début d'étape 9)

- **Projet Supabase « prod »** : `disparitions-prod` (knsztowskcavsuxobfhb), Paris, plan gratuit. Schéma seul, sans données de démo ni numéros de test. La CLI reste liée à « dev » ; « prod » se vise explicitement avec `--remote=knsztowskcavsuxobfhb` / `--project-ref`.
- **Codes de connexion** : faute de budget SMS, on démarre avec un **code par e-mail**, puis on passera à **WhatsApp « inversé »** (la personne écrit à la plateforme, qui répond avec le code ; API WhatsApp de Meta) dès que le compte Meta Business et une puce dédiée sont prêts. Le numéro de téléphone reste demandé (contact pour la police et la famille), mais il n'est pas confirmé tant que l'e-mail sert d'identité.
- **Adresse** : `alertesbj.noviaagency.net` pour le pilote (à revoir ; garder une redirection si on change).
- **PostHog** : version légère écrite à la main (sans la bibliothèque), sans cookies.
- **E-mails des codes (10 décembre 2026)** : Brevo, domaine `noviaagency.net` authentifié (DKIM `brevo1`/`brevo2`, DMARC `p=none` avec rapports Brevo, DNS chez l'hébergeur cPanel). Expéditeur « Alertes disparitions BJ » `codes@noviaagency.net`. Supabase prod : SMTP Brevo, modèles en français, code à 6 chiffres valable 10 minutes, 30 e-mails par heure. Envoi réel vérifié.

## Choix techniques (étape 9)

- **Mode de connexion** : `NEXT_PUBLIC_CONNEXION=email` (prod) ou `sms` (défaut, « dev » et ses numéros de test). `PAR_EMAIL` et `EcranIdentifiant` (`Connexion.tsx`) basculent tous les parcours. En mode e-mail, le numéro est un simple contact : `avis_prive.telephone_contact` (passé à `publier_avis`, obligatoire si le profil n'a pas de numéro) et `informations.telephone_rappel` (seulement si le témoin accepte d'être rappelé). Ces colonnes ne sont jamais lisibles directement : seulement via `telephone_declarant` / `telephone_temoin` (journalisés).
- **E-mail des codes** : il faut un SMTP à soi dans Supabase (Brevo ou Resend) : sans lui, le plan gratuit refuse le modèle d'e-mail en français (`supabase/templates/code.html`, code à 6 chiffres valable 10 minutes) et limite fortement les envois.
- **Mesure d'audience** : entièrement côté serveur (`src/lib/mesure.ts`), 0 Ko de JavaScript. Pages vues comptées dans le proxy (chargements complets de page seulement), `avis_publie` dans `annoncerPublication`, `partage_whatsapp` via la redirection `/partage` (destination toujours `wa.me`). Visiteur = empreinte du jour (sel + jour + IP + navigateur), IP jamais transmise, pas de profil PostHog. Rien n'est envoyé sans `NEXT_PUBLIC_POSTHOG_KEY`.
- **Polices** : fichiers allégés (sans « hinting ») avec fontTools, ~39 Ko préchargés par page au lieu de ~55. Préconnexion au stockage Supabase dans l'en-tête HTTP.
- **Mise en forme** : pas de Prettier dans le projet (lignes longues écrites à la main) : ne pas lancer `prettier --write`.

## Décisions validées (11 décembre 2026, corrections de l'audit `audits/audit-2026-12-11.md`)

- **Avis** : plus aucune modification directe (`update`) par le déclarant ; tout passe par les fonctions RPC. Un déclencheur refuse un chemin de fichier hors du dossier du déclarant, et la tâche `taches-fichiers` ne déplace que les fichiers de ce dossier (sauf avis fictifs).
- **Profils et journal** : l'équipe ne lit plus `profiles.telephone` / `profiles.email` (numéros seulement par les fonctions journalisées) ; le journal n'est lisible que par l'équipe.
- **Stockage** : un fichier déjà utilisé par un avis ne se remplace ni ne se supprime ; compte banni sans droit sur ses fichiers ; `limite_fichiers_par_jour` (30) ; fichiers orphelins de plus d'un jour supprimés par la tâche des fichiers (`fichiers_avis_orphelins`).
- **Inscription** : crochet Auth `before_user_created` → `hook_avant_creation_compte` (adresses jetables refusées), actif en dev et en prod. CAPTCHA Cloudflare Turnstile actif en prod (widget « Alertes disparitions BJ », mode « Managed », invisible pour la plupart des visiteurs) : clé de site `NEXT_PUBLIC_TURNSTILE_SITE_KEY` sur Vercel, clé secrète dans Supabase (Attack Protection). En dev, pas de CAPTCHA.
- **Messages signalés** : la famille signale un message reçu (`signaler_information`) ; onglet « Messages signalés » en modération (`traiter_signalement_information`, blocage possible de l'auteur).
- **Partage** : `/partage?source=…&code=…` écrit lui-même le message à partir de l'avis (plus de texte libre).
- **En-têtes** : `next.config.ts` (anti-iframe, nosniff, Referrer-Policy, Permissions-Policy ; CSP complète en « report-only »).
- **DNS** : `include:spf.brevo.com` dans le SPF ; CAA `letsencrypt.org`, `sectigo.com`, `comodoca.com`. DMARC reste `p=none` jusqu'à fin décembre 2026 (rapports à relire), puis `quarantine`.
- **Prod** : le compte du porteur de projet est administrateur.
