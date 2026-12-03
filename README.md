# Mes dépenses

Une petite application pour noter ses dépenses du quotidien **en les disant à voix haute**, au moment où l'on paie : au marché, dans un gbaka, à la pharmacie…

Elle a été pensée pour une maman à Abidjan, et peut servir à toutes celles et ceux qui veulent savoir où part leur argent.

## L'histoire du projet
Je ne suis pas développeur. Ma mère avait du mal à suivre ses dépenses du quotidien (en liquide, par Wave, par Orange Money, souvent sans facture). J'ai donc voulu lui faire une app simple, belle et gratuite.

C'est **la toute première app que je crée**, en « vibe coding » avec Claude : je décris ce que je veux, Claude écrit le code et m'explique chaque étape. Tout ça est nouveau pour moi. Je le fais pour m'amuser, pour apprendre et, si possible, pour aider d'autres familles.

Les retours, les idées et les conseils sont les bienvenus. Soyez indulgents avec le débutant 🙂

## Ce qu'elle fait
- 🎤 **On touche le micro et on dit sa dépense** : « garba deux mille cinq cents en liquide ».
- 🧠 L'app trouve toute seule le **montant**, la **catégorie** (Nourriture, Transport, Maison, Crédit et data, Famille, Santé, Perso, Autre) et le **moyen de paiement** (Liquide, Wave, Orange Money, Carte). Elle comprend le vocabulaire ivoirien : woro-woro, Yango, attiéké, CIE, SODECI, unités…
- ✏️ En cas d'erreur, on corrige en un tap, et l'app s'en souvient pour la prochaine fois.
- 📊 Un écran **Suivi** montre le total du mois, réparti par catégorie et par jour.
- 💾 Un bouton envoie une **copie de secours** (fichier CSV, lisible dans Excel) à un proche par WhatsApp.

## Gratuite et privée
- Pas de compte, pas d'abonnement, pas de publicité.
- **Les dépenses restent sur le téléphone.** Rien n'est envoyé sur internet, sauf la voix pendant la dictée (transcrite par Chrome) et la copie qu'on choisit d'envoyer soi-même.
- Elle fonctionne **sans internet**. Seule la dictée en a besoin ; sans réseau, on peut écrire sa dépense.

## L'installer sur un téléphone Android
1. Ouvrir l'adresse de l'app dans **Chrome** : https://jedi-tricks.github.io/-mes-depenses/
2. Toucher **Installer** (ou le menu ⋮ puis **Ajouter à l'écran d'accueil**).
3. L'ouvrir depuis son icône. Au premier lancement, un petit guide explique tout.

## Pour les curieux (le code)
Le projet est volontairement simple : HTML, CSS et JavaScript, sans framework.
- `index.html` : la structure de la page
- `style.css` : l'apparence
- `detection.js` : comprendre la phrase dictée
- `stockage.js` : garder les dépenses sur le téléphone
- `app.js` : relier le tout
- `sw.js` : le fonctionnement sans internet
- `tests/` : les tests de la détection (`node tests/lancer.js`)

Le fichier `CLAUDE.md` résume les choix du projet.
