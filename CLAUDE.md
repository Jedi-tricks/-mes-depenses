# Mes dépenses

Application web installable (PWA) pour que les mamans (la première utilisatrice vit à Abidjan) notent chaque dépense du quotidien au moment où elle paie, en la dictant avec le micro de son clavier.

## Pour qui, et sur quoi
- Utilisatrice : à l'aise avec les apps grand public, sensible au design, mais pas technicienne.
- Téléphone : **Samsung Galaxy A06 (Android)**, avec Chrome.
- Le porteur du projet n'est pas développeur et veut apprendre : expliquer en français simple ce qu'on fait et pourquoi.

## Contraintes (à respecter absolument)
- 100 % gratuit : pas de serveur, pas d'API payante, pas de compte.
- Données stockées **sur le téléphone** (IndexedDB + `navigator.storage.persist()`), app utilisable **sans internet** (service worker).
- Hébergement gratuit sur **GitHub Pages**.
- Code simple : HTML, CSS, JavaScript **sans framework ni outil de build**. Commentaires en français.
- Interface en français, tutoiement.

## Fonctionnalités V1
1. **Un gros bouton micro « appuyer et maintenir »** (retour du test avec la maman, 2026-12-03 : l'écoute se coupait pendant ses pauses). Tant que le doigt est posé, on écoute (`continuous = true`, relance automatique si Chrome coupe après un silence, texte cumulé). On relâche : on écoute encore 0,7 s puis on enregistre. Un simple tap (< 0,5 s) passe en **mains libres** jusqu'au tap suivant. Compteur 0:00, vibrations, 2 min maximum. Garde-fou : si le micro ne démarre pas en 4 s, on passe au champ texte. Reconnaissance vocale de Chrome (`webkitSpeechRecognition`, gratuite mais **nécessite internet**). Sans réseau : « Écrire plutôt ».
   - Raccourci d'app (manifest `shortcuts`) : appui long sur l'icône → « Dicter une dépense » (`?dicter=1`, écoute en mains libres dès l'ouverture). Un bouton dans le centre de contrôle Android est impossible sans app native.
2. Détection automatique (`detection.js`) :
   - le montant en FCFA, quel que soit le format : « 3000 », « 3 000 », « 3.000 », « 3000 F », « trois mille », « deux mille cinq cent francs ». « deux mille cinq » = 2 500 (façon de parler ivoirienne).
   - la catégorie par mots-clés, avec du vocabulaire ivoirien, en **grandes familles + sous-catégories** (retour du test : il manquait offrandes, scolarité, travaux) : Nourriture, Maison, Travaux, Transport, Téléphone et internet, Famille, École, Santé, Offrandes et dons, Perso, Épargne et tontine, Autre. La détection remplit la sous-catégorie ; pour corriger on choisit la famille (enregistrée tout de suite) puis, si on veut, la sous-catégorie. Les anciennes catégories (« Nourriture/marché », « Crédit et data ») sont renommées au démarrage. Liste des mots-clés : `FAMILLES` dans `detection.js` (« ! » = mot fort, `_famille` = mot sans sous-catégorie).
   - le moyen de paiement : Liquide, Wave, Orange Money (« OM »), Carte, sinon « Non précisé ».
   - la date et l'heure, automatiquement.
3. Une confirmation (« ✓ Enregistré, c'est gardé sur ton téléphone ») avec montant, catégorie et paiement. Un tap sur une case permet de corriger. Une correction de catégorie est **apprise** : les mots de la phrase sont associés à la bonne catégorie (réglage `motsAppris`).
4. La liste des dépenses du jour avec le total. Chaque dépense peut être modifiée ou supprimée (avec une double confirmation pour la suppression).
5. Un écran **Suivi** : total du mois, barres par catégorie, répartition par moyen de paiement, liste jour par jour (on peut ouvrir un jour et modifier ses dépenses).
6. **Accueil (onboarding)** à la première ouverture, rejouable avec le bouton « ? » : 1) bienvenue + prénom facultatif (« Qu'as-tu payé, Adjoua ? »), 2) préparation à la permission micro de Chrome (fausse fenêtre « Autoriser »), 3) essai guidé « pain deux cents en liquide » qui n'est **pas** enregistré. Puis des **astuces intégrées** dans l'élément concerné (carte de confirmation, carte « Par catégorie »), une seule fois chacune avec « Compris » — pas de bulles flottantes : elles se décrochaient quand l'écran bougeait et un rappel de copie après 7 jours sans copie. Pas de chatbot (API payante + internet).
7. Un bouton **« Envoyer à [proche] »** (l'app doit pouvoir servir à d'autres mamans : **aucun prénom en dur dans le code**, le dépôt est public). Au premier envoi, l'app demande le prénom du proche de confiance ; sinon le bouton dit « Envoyer une copie ». Ancienne description : dans l'écran Suivi : exporte *toutes* les dépenses en CSV (séparateur `;`, UTF-8 avec BOM pour Excel) et ouvre le menu de partage d'Android (WhatsApp). C'est la **copie de secours**.

8. **Plusieurs dépenses en une phrase** (« pain 500, taxi 1000 par Wave et unités 2000 ») : `Detection.analyserTout` coupe sur les virgules, « et », « puis », « ensuite » (pas le « et » de « vingt et un ») et recolle un morceau sans montant au suivant. Un paiement dit dans un morceau ne vaut que pour lui ; « tout en liquide » vaut pour toutes. L'app montre un **récapitulatif** (« J'ai compris 3 dépenses », cases « ❔ » à toucher, « Tout enregistrer », « En fait, c'est une seule dépense »). Une seule dépense : enregistrement direct, comme avant.
9. **Questions quand une info manque** : la dépense est enregistrée tout de suite (on ne bloque jamais), puis la carte de confirmation pose la question (« Payé comment ? » avec « Je ne sais plus », « C'est pour quoi ? »). Sans réponse, la fiche garde `manque: [...]` (« à compléter ») et Suivi affiche « N lignes à compléter ». Le montant reste obligatoire.
10. **Dépôts, retraits et argent reçu** (`type: 'depot' | 'retrait' | 'recu'`, `compte`) : ce sont des **mouvements**, pas des dépenses. Ils sont affichés en gris et ne comptent pas dans les totaux. Les **frais** (« 500 de frais ») sont des dépenses (Autre › Frais de transfert), payées avec le compte du retrait. Bouton « C'est une dépense, en fait » en cas d'erreur.
   - **Argent reçu** (« mon fils m'a envoyé 20 000 », « tontine reçue », « j'ai reçu… ») : **facultatif**, aucune question posée, compte possible Liquide / Wave / Orange Money / Banque. Carte « Argent reçu » à part dans Suivi (cachée s'il n'y en a pas). « J'ai envoyé 10 000 à ma sœur » reste une dépense Famille › Aide et envois.
11. **Soldes estimés Wave et Orange Money : ÉTEINTS** (décision du 2026-12-04, après un « conseil » : un solde estimé serait souvent faux car l'app ne voit pas l'argent reçu, et les vérifications donnaient l'impression d'être contrôlée). Interrupteur `SOLDES_ACTIFS = false` dans `app.js` : aucune question de solde, carte « Mes comptes » cachée. Le code reste en place pour pouvoir le rallumer. Pas de rappel hebdomadaire non plus. Prochaine étape : 2 semaines d'usage, puis comparer retraits Wave/OM et liquide noté pour mesurer les oublis.

La copie CSV a les colonnes : Date, Heure, Type, Montant, Catégorie, Sous-catégorie, Paiement ou compte, À compléter, Texte dicté.

## Choix de design (direction « Wax élégant »)
- Couleurs : fond de page sable `#EFE3CA` avec cartes blanc pur et bordure `#C4AE85` (les cartes ivoire sur ivoire étaient invisibles au soleil), champs bordés `#9C8862` (contraste ≥ 3:1), texte secondaire `#4A514C` ; ivoire `#FBF6EC`, vert profond `#14463A`, jaune safran `#E9A92B`, terre `#B5452B` pour la suppression.
- Polices : DM Serif Display (titres) et DM Sans (texte), incluses dans `fonts/` (licence OFL).
- Bandeau vert avec un discret motif géométrique inspiré du wax et un liseré de pagne.
- Un seul gros bouton principal par écran, textes de 18 px minimum, animations courtes.
- Le bouton d'export ne s'appelle **pas** « Sauvegarder » : elle croirait devoir sauvegarder après chaque dépense, alors que tout est enregistré automatiquement.

## Organisation des fichiers
| Fichier | Rôle |
|---|---|
| `index.html` | Structure de la page |
| `style.css` | Apparence |
| `detection.js` | Comprendre la phrase (montant, catégorie, paiement) — testable seul |
| `stockage.js` | Enregistrer sur le téléphone (IndexedDB) |
| `app.js` | Relier le tout : écrans, boutons, export |
| `sw.js` | Fonctionnement hors ligne. **Augmenter `VERSION` à chaque mise à jour.** |
| `manifest.webmanifest`, `icons/` | Installation sur l'écran d'accueil |
| `tests/` | `node tests/lancer.js` ou ouvrir `tests/index.html` |

## Tester
- Détection : `node tests/lancer.js` (toutes les phrases de `tests/cas.js` doivent passer). Pour ajouter un cas, ajouter une ligne dans `tests/cas.js`.
- App : `python3 -m http.server` dans ce dossier, puis ouvrir `http://localhost:8000`.

## Hors V1 (idées pour plus tard)
- Deux montants sans séparateur (« pain 500 taxi 1000 ») restent une seule dépense.
- Pas de MTN MoMo / Moov Money dans les moyens de paiement.
- Budget par catégorie (idée de David, 2026-12-04) : 3-4 enveloppes au mois, montants proposés d'après le 1er mois, dépassement dit sans gronder. À faire après les 2 semaines de test, avec son accord.
- Pas de rappel automatique pour envoyer la copie de secours (seulement « Dernière copie envoyée il y a X jours »).
