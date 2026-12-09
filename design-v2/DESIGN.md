# Direction artistique 2 : chaleureuse, photo d'abord, couleurs du Bénin

Ce document remplace la partie « Design » du cahier des charges. Les fichiers `maquettes/*.html` sont les maquettes de référence (format d'un outil de design : ignorer la syntaxe `{{...}}`, `<sc-for>`, `<x-dc>` et le script ; ne regarder que la structure, les tailles et les couleurs).

## Intentions

- Inspiré de Wave (une action principale par écran, gros éléments), Citizen (urgence et proximité : « à 3 km », « il y a 2 h »), Airbnb (cartes arrondies, photo en grand), Duolingo (une question par écran, progression visible) et des avis de recherche imprimés (photo et nom d'abord).
- Les couleurs du drapeau ont chacune un seul rôle. On ne les mélange pas pour décorer.
- Pas de dégradés, pas d'ombres lourdes, pas d'emoji, pas d'illustrations 3D.

## Couleurs (tokens)

| Token | Valeur | Rôle |
| --- | --- | --- |
| `fond` | #FFF8F1 | fond de toutes les pages (crème chaud) |
| `surface` | #FFFFFF | cartes, tuiles, champs |
| `encre` | #111111 | texte principal, carte d'alerte urgente, bouton « J'ai une information » |
| `encre-douce` | #3D3934 | texte secondaire fort |
| `gris` | #6B655E | texte secondaire, libellés, icônes inactives |
| `trait` | #F0E6DA | bordures, segments de progression non faits |
| `rouge` | #D50F27 | alerte et action principale : boutons, pastille « Recherché », bouton central « Signaler » |
| `rouge-teinte` | #FDE6E9 | fond d'icône sur une carte claire |
| `vert` | #008751 | bonnes nouvelles uniquement : « Retrouvé(e) », coche de réussite |
| `vert-teinte` | #E6F6EE | fond des encarts de bonne nouvelle (texte #0B4F33) |
| `jaune` | #FCD116 | accent rare : toujours sur fond noir, ou en fond avec texte noir. Jamais en texte sur fond clair |
| `placeholder-photo` | #FFD9C9 | fond quand il n'y a pas de photo |

Contrastes vérifiés : blanc sur rouge 5,3:1, blanc sur vert 4,6:1, jaune sur encre 12,8:1.

**Signature drapeau** : trois traits arrondis de 22 × 5 px, espacés de 4 px, vert puis jaune puis rouge. Une seule fois par écran (sous le titre de l'accueil, en haut du volet de la fiche, en haut de l'écran de confirmation). Aussi sur l'image d'aperçu WhatsApp.

**Badge « Vérifié par la police »** : fond encre, texte blanc, coche jaune. Sur fond noir : fond blanc à 12 %, texte et coche jaunes.

## Typographie

- **Titres** : Bricolage Grotesque, graisse 800 uniquement, interlettrage -0,02em, interligne 1 à 1,05. Tailles : 31 à 34 px pour le titre d'écran, 26 px pour un nom sur carte, 21 px pour un titre de section.
- **Texte** : garder Atkinson Hyperlegible (lisibilité pour un public peu habitué à lire sur écran), 16 px minimum pour le texte courant, 13 à 15 px pour le secondaire, 11 px seulement pour les libellés de la barre du bas.
- Polices hébergées localement, en woff2, sous-ensemble latin + caractères accentués. Bricolage Grotesque en une seule graisse pour tenir le budget poids. Supprimer Space Grotesk.

## Formes

- Rayons : 26 px (grandes cartes), 22 px (cartes moyennes), 18 à 20 px (boutons, tuiles, choix), 999 px (pastilles).
- Zones tactiles : 48 px minimum, 56 à 58 px pour les boutons principaux, 72 px pour les choix de réponse.
- Espacement vertical entre blocs : 16 à 22 px. Marges latérales : 20 px.
- Icônes au trait (Lucide), épaisseur 2 à 2,6, toujours accompagnées d'un mot.

## Écrans

**Accueil**
1. En haut : sélecteur de ville (pastille blanche avec icône de lieu), cloche de notifications.
2. Titre « Aidons-les à rentrer chez eux. » puis la signature drapeau.
3. Carte d'alerte urgente (fond encre, rayon 26) : pastille rouge « ALERTE ENFANT » avec point blanc, « il y a 2 h », photo 92 × 108, nom en 26 px, lieu et distance, badge vérifié, deux boutons « J'ai une info » (blanc) et « Partager ».
4. « Près de chez vous » : rangée horizontale défilante de cartes 146 px (photo 128 px, pastille jaune « Depuis 3 j », nom, lieu et distance).
5. Encart vert de bonne nouvelle : « Esther, 14 ans, est rentrée chez elle. Merci aux N personnes qui ont partagé son avis. »
6. Barre du bas flottante (blanche, rayon 26) : Accueil, Chercher, bouton central rouge « Signaler » surélevé, Mes avis, Aide.

**Fiche d'un avis**
1. Photo en haut sur 350 px, boutons ronds blancs « Retour » et « Partager », pastille rouge « Recherché depuis 26 h ».
2. Volet crème qui chevauche la photo (rayon 28 en haut) : signature drapeau, nom en 32 px, référence BJ-XXXX, « 9 ans · Garçon », badge vérifié.
3. Tuiles : « Vu pour la dernière fois » (pleine largeur, icône de lieu), « Tenue », « Infos reçues » (chiffre en grand).
4. Ligne d'avertissement anti-arnaque + « Appelez le 117 ».
5. Barre du bas fixe : « Partager » (fond vert-teinte) et « J'ai une information » (fond encre).

**Déclaration (une question par écran)**
1. Bouton fermer, « Étape 2 sur 6 », barre de progression en 6 segments (rouges quand faits).
2. Prénom de la personne en petit (rouge), question en 34 px (« Quel âge a-t-il ? »), aide en gris.
3. Grandes cases à toucher (72 px) plutôt que des champs à remplir ; la case choisie a une bordure encre de 2 px et une coche.
4. Option « Je connais l'âge exact » avec un petit champ.
5. En bas : « Répondre par un message vocal » (bordure pointillée, icône micro) puis gros bouton rouge « Continuer ».

**Avis publié**
1. Fond encre. Signature drapeau, grande coche verte, titre « L'avis de Koffi est en ligne. »
2. Phrase clé en jaune : « Les premières heures comptent le plus. »
3. Aperçu de l'avis tel qu'il apparaîtra dans WhatsApp.
4. Gros bouton blanc « Envoyer sur WhatsApp », puis « Copier le lien » et « Autres applis ».
5. Encart : « Vous avez porté plainte ? Demandez la vérification par la police. »

## Règles

- Le budget de 200 Ko par page publique reste obligatoire (`npm run budget`).
- Appliquer la direction écran par écran, en commençant par l'accueil et la fiche, en gardant tout le fonctionnement existant.
- Les espaces internes (modération, commissariat) reprennent les tokens mais restent sobres.
