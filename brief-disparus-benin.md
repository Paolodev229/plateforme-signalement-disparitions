# Disparus Bénin : brief de développement (MVP)

Nom provisoire. Plateforme pour signaler rapidement une personne disparue au Bénin, partager l'avis, recevoir des informations de témoins et clore l'avis quand la personne est retrouvée.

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

## Design (éviter l'effet « fait par une IA »)

- Pas de dégradés, pas de violet, pas d'emoji, pas de cartes génériques avec ombres partout, pas d'illustrations 3D.
- S'inspirer des **avis de recherche imprimés** que les gens connaissent déjà : fond clair, nom en grand, photo nette, bandeau de couleur franche, informations en blocs lisibles.
- Palette : fond blanc cassé (#F6F5F2), texte presque noir (#16181D), orange brûlé pour l'alerte et l'action (#C2410C), vert pour « retrouvé » (#15803D), bleu pour « vérifié police » (#1D4ED8). Contrastes conformes WCAG AA.
- Typographie très lisible : Atkinson Hyperlegible ou Inter pour le texte, Space Grotesk pour les titres. Polices hébergées localement.
- Icônes simples au trait (Lucide), toujours accompagnées d'un mot.

## Façon de travailler

1. Commencer par initialiser le projet, le schéma Supabase (migrations SQL versionnées) et les règles d'accès.
2. Construire d'abord le parcours public complet avec des données de démonstration, puis l'authentification par SMS, puis les espaces internes.
3. Fichier `.env.example` documenté, README avec les étapes pour lancer en local.
4. Tester chaque écran à 360 px de large et en réseau ralenti (3G) dans le navigateur.
5. Me montrer chaque étape terminée avant de passer à la suivante.

## Hors périmètre du MVP

Alertes SMS de masse par zone, flux pour les télévisions et radios, appli sur les stores, statistiques publiques. On les prévoit dans le modèle de données sans les construire.
