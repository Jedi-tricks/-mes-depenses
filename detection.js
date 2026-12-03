/* =====================================================================
   detection.js — le « cerveau » de l'app
   ---------------------------------------------------------------------
   Il reçoit la phrase dictée (ex : « garba deux mille cinq cent en liquide »)
   et en déduit :
     - le montant en FCFA        -> trouverMontant()
     - la catégorie              -> trouverCategorie()
     - le moyen de paiement      -> trouverPaiement()
   La fonction principale est analyser(texte, motsAppris).
   Ce fichier ne dépend de rien d'autre : on peut le tester tout seul.
   ===================================================================== */
(function (global) {
  'use strict';

  /* ---------- 1. Les listes de référence ---------- */

  const CATEGORIES = [
    'Nourriture/marché', 'Maison', 'Transport', 'Crédit et data',
    'Famille', 'Santé', 'Perso', 'Autre'
  ];

  const PAIEMENTS = ['Liquide', 'Wave', 'Orange Money', 'Carte', 'Non précisé'];

  // Mots-clés par catégorie. Ils sont écrits SANS accents et en minuscules,
  // car la phrase est « nettoyée » de la même façon avant la comparaison.
  // Un mot trouvé au pluriel (« tomates ») compte aussi.
  const MOTS_CLES = {
    'Nourriture/marché': [
      'marche', 'garba', 'attieke', 'alloco', 'foutou', 'placali', 'kabato', 'choukouya',
      'kedjenou', 'riz', 'pain', 'poisson', 'viande', 'poulet', 'boeuf', 'mouton', 'porc',
      'legume', 'tomate', 'oignon', 'piment', 'gombo', 'aubergine', 'banane', 'igname',
      'manioc', 'huile', 'sucre', 'lait', 'cafe', 'the', 'eau', 'sel', 'cube', 'maggi',
      'oeuf', 'fromage', 'yaourt', 'jus', 'boisson', 'sucrerie', 'bissap', 'gnamakoudji',
      'gingembre', 'beignet', 'croissant', 'restaurant', 'resto', 'maquis', 'dejeuner',
      'diner', 'petit dejeuner', 'repas', 'nourriture', 'manger', 'courses', 'supermarche',
      'carrefour', 'prosuma', 'sauce', 'graine', 'arachide', 'feuille', 'fruit', 'mangue',
      'ananas', 'papaye', 'avocat', 'thon', 'sardine', 'crevette', 'crabe', 'escargot',
      'farine', 'spaghetti', 'pates', 'macaroni', 'couscous', 'mil', 'mais', 'haricot',
      'condiment', 'epice', 'boulangerie', 'patisserie', 'glace', 'biscuit', 'bonbon',
      'chocolat', 'gateau', 'soupe', 'claclo', 'degue', 'tchep', 'kedjenou', 'sandwich',
      'chawarma', 'pizza', 'poisson braise', 'poulet braise', 'vivriers', 'boucherie'
    ],
    'Maison': [
      'cie', 'sodeci', 'electricite', 'courant', 'lumiere', 'facture', 'loyer', 'gaz',
      'menage', 'savon', 'detergent', 'javel', 'omo', 'eponge', 'balai', 'nettoyage',
      'reparation', 'plombier', 'electricien', 'menuisier', 'macon', 'ampoule', 'meuble',
      'ustensile', 'casserole', 'marmite', 'gardien', 'servante', 'bonne', 'menagere',
      'canal', 'canal plus', 'startimes', 'abonnement tele', 'jardinier', 'peinture',
      'quincaillerie', 'insecticide', 'moustiquaire', 'matelas', 'drap', 'compteur',
      'prepaye', 'facture d eau', 'facture de courant', 'climatiseur', 'ventilateur',
      'frigo', 'pile', 'bougie', 'charbon', 'papier toilette', 'papier hygienique'
    ],
    'Transport': [
      'gbaka', 'woro woro', 'woro', 'taxi', 'yango', 'uber', 'heetch', 'bolt', 'moto',
      'taxi moto', 'bus', 'sotra', 'bateau', 'bateau bus', 'carburant', 'essence',
      'gasoil', 'station', 'parking', 'peage', 'transport', 'deplacement', 'car', 'utb',
      'ticket', 'billet', 'avion', 'vidange', 'garage', 'mecanicien', 'pneu',
      'lavage voiture', 'voiture', 'gare', 'chauffeur', 'course yango', 'course taxi',
      'metro', 'train', 'tricycle', 'velo'
    ],
    'Crédit et data': [
      'unite', 'credit', 'recharge', 'forfait', 'data', 'internet', 'pass', 'mega',
      'appel', 'telephone', 'mtn', 'moov', 'wifi', 'box', 'fibre', 'puce', 'sim',
      'pass internet', 'credit telephone', 'connexion'
    ],
    'Famille': [
      'enfant', 'fils', 'fille', 'petit fils', 'petite fille', 'petits enfants', 'cadeau',
      'anniversaire', 'bapteme', 'mariage', 'funerailles', 'deuil', 'obseques', 'dot',
      'ecole', 'scolarite', 'frais scolaires', 'cantine', 'fourniture', 'cahier', 'livre',
      'maman', 'papa', 'tantie', 'tonton', 'neveu', 'niece', 'cousin', 'cousine', 'frere',
      'soeur', 'mari', 'epoux', 'belle famille', 'belle soeur', 'beau frere', 'famille',
      'envoi', 'aide', 'petit', 'bebe', 'couches', 'naissance', 'visite', 'parent'
    ],
    'Santé': [
      'pharmacie', 'medicament', 'docteur', 'medecin', 'clinique', 'hopital', 'chu',
      'consultation', 'analyse', 'labo', 'laboratoire', 'ordonnance', 'dentiste',
      'lunettes', 'opticien', 'soins', 'infirmier', 'infirmiere', 'vaccin', 'paracetamol',
      'palu', 'paludisme', 'tension', 'sirop', 'mutuelle', 'assurance maladie', 'kine',
      'radio', 'echographie', 'piqure', 'pansement', 'sante', 'comprime'
    ],
    'Perso': [
      'coiffure', 'coiffeur', 'coiffeuse', 'salon', 'tresse', 'meche', 'perruque',
      'pagne', 'wax', 'tissu', 'vetement', 'habit', 'robe', 'boubou', 'chaussure',
      'sandale', 'sac', 'bijou', 'bijoux', 'montre', 'creme', 'pommade', 'lait de toilette',
      'parfum', 'maquillage', 'ongles', 'manucure', 'pedicure', 'couture', 'couturier',
      'couturiere', 'tailleur', 'eglise', 'quete', 'dime', 'offrande', 'mosquee', 'zakat',
      'tontine', 'cinema', 'journal', 'sortie', 'sport', 'loisir', 'beaute', 'pressing'
    ]
  };

  // Mots qui ne veulent rien dire tout seuls : on ne les apprend pas.
  const MOTS_VIDES = new Set((
    'le la les l un une des de du d au aux a en et ou pour par avec sur dans chez ce cet cette ' +
    'ces mon ma mes ton ta tes son sa ses notre nos leur leurs je j tu il elle on nous vous ils ' +
    'elles me m te t se s y qui que qu quoi est c ai as a ete fait payer paye payee donne achete ' +
    'achat acheter pris prendre depense depenses francs franc f fcfa cfa cefa euros mille cent ' +
    'liquide cash espece especes wave orange money om carte bancaire visa cb aujourd hui ce matin ' +
    'soir midi hier encore aussi tout tous toute plus moins tres bien'
  ).split(' '));

  /* ---------- 2. Nettoyer la phrase ---------- */

  // « Attiéké 1.500F » -> « attieke 1500 f »
  function nettoyer(texte) {
    return String(texte || '')
      .toLowerCase()
      .normalize('NFD').replace(/[̀-ͯ]/g, '')   // enlève les accents
      .replace(/[’'`\-_/]/g, ' ')                          // apostrophes et tirets -> espace
      .replace(/(\d)[ .,  ](?=\d{3}(?!\d))/g, '$1') // « 3 000 », « 3.000 » -> « 3000 »
      .replace(/(\d)[ .,  ](?=\d{3}(?!\d))/g, '$1') // 2e passage pour « 1 000 000 »
      .replace(/(\d)([a-z])/g, '$1 $2')                    // « 3000f » -> « 3000 f »
      .replace(/([a-z])(\d)/g, '$1 $2')                    // « x2 » -> « x 2 »
      .replace(/[^a-z0-9+ ]/g, ' ')                        // ponctuation -> espace
      .replace(/\s+/g, ' ')
      .trim();
  }

  /* ---------- 3. Trouver le montant ---------- */

  const UNITES = {
    zero: 0, un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7,
    huit: 8, neuf: 9, dix: 10, onze: 11, douze: 12, treize: 13, quatorze: 14,
    quinze: 15, seize: 16, vingt: 20, vingts: 20, trente: 30, quarante: 40,
    cinquante: 50, soixante: 60, septante: 70, huitante: 80, octante: 80, nonante: 90
  };
  const MULTIPLICATEURS = { cent: 100, cents: 100, mille: 1000, milles: 1000, million: 1e6, millions: 1e6 };
  const MOTS_MONNAIE = new Set(['f', 'fr', 'frs', 'franc', 'francs', 'fcfa', 'cfa', 'cefa', 'xof']);
  // Après ces mots, le nombre est une quantité, pas un prix (« 2 kg », « 1 go »)
  const MOTS_QUANTITE = new Set([
    'kg', 'kilo', 'kilos', 'g', 'gramme', 'grammes', 'go', 'gb', 'mo', 'mb', 'l', 'litre',
    'litres', 'h', 'heure', 'heures', 'jour', 'jours', 'semaine', 'semaines', 'mois', 'min',
    'minute', 'minutes', 'fois', 'personnes', 'ans'
  ]);

  function estMotNombre(mot) {
    return /^\d+$/.test(mot) || mot in UNITES || mot in MULTIPLICATEURS;
  }

  // Transforme une suite de mots-nombres en valeur :
  // ["deux","mille","cinq","cent"] -> 2500 ; ["5","mille"] -> 5000
  function calculer(mots) {
    let total = 0, courant = 0, precedent = null;
    for (const mot of mots) {
      if (/^\d+$/.test(mot)) {
        courant += parseInt(mot, 10);
      } else if (mot in UNITES) {
        const v = UNITES[mot];
        if ((v === 20) && precedent === 'quatre') courant += 80 - 4;   // quatre-vingt
        else courant += v;
      } else if (mot === 'cent' || mot === 'cents') {
        courant = (courant || 1) * 100;
      } else if (mot in MULTIPLICATEURS) {
        total += (courant || 1) * MULTIPLICATEURS[mot];
        courant = 0;
      }
      precedent = mot;
    }
    // Façon de parler ivoirienne : « deux mille cinq » veut dire 2 500, pas 2 005.
    const n = mots.length;
    if (n >= 2 && (mots[n - 2] === 'mille' || mots[n - 2] === 'milles') &&
        mots[n - 1] in UNITES && UNITES[mots[n - 1]] >= 1 && UNITES[mots[n - 1]] <= 9) {
      courant = courant * 100;
    }
    return total + courant;
  }

  // Cherche tous les nombres de la phrase et garde le plus probable.
  function trouverMontant(texte) {
    const mots = nettoyer(texte).split(' ');
    const candidats = [];
    let i = 0;
    while (i < mots.length) {
      if (!estMotNombre(mots[i])) { i++; continue; }
      const groupe = [];
      while (i < mots.length) {
        if (estMotNombre(mots[i])) { groupe.push(mots[i]); i++; }
        // « vingt et un », « mille et cinq cents » : le « et » relie deux nombres
        else if (mots[i] === 'et' && groupe.length && i + 1 < mots.length && estMotNombre(mots[i + 1])) { i++; }
        else break;
      }
      // Deux nombres en chiffres collés (« 2 1500 ») = deux nombres différents
      const sousGroupes = [];
      let actuel = [];
      for (const g of groupe) {
        if (/^\d+$/.test(g) && actuel.length && /^\d+$/.test(actuel[actuel.length - 1])) {
          sousGroupes.push(actuel); actuel = [];
        }
        actuel.push(g);
      }
      if (actuel.length) sousGroupes.push(actuel);

      sousGroupes.forEach(function (sg, k) {
        const valeur = calculer(sg);
        const estDernier = k === sousGroupes.length - 1;
        const suivant = estDernier ? (mots[i] || '') : '';
        const suivant2 = estDernier ? (mots[i + 1] || '') : '';
        candidats.push({
          valeur: valeur,
          monnaie: MOTS_MONNAIE.has(suivant) || (suivant === 'f' && suivant2 === 'cfa'),
          quantite: MOTS_QUANTITE.has(suivant),
          enLettres: sg.length === 1 && !/^\d+$/.test(sg[0])
        });
      });
    }

    // 1) un nombre suivi de « F », « francs », « FCFA »… est forcément le prix
    const avecMonnaie = candidats.filter(c => c.monnaie && c.valeur > 0);
    if (avecMonnaie.length) return Math.max.apply(null, avecMonnaie.map(c => c.valeur));
    // 2) sinon le plus grand nombre qui n'est pas une quantité et qui fait au moins 25 F
    const possibles = candidats.filter(c => !c.quantite && c.valeur >= 25);
    if (possibles.length) return Math.max.apply(null, possibles.map(c => c.valeur));
    return null; // pas trouvé : l'app demandera le montant
  }

  /* ---------- 4. Trouver le moyen de paiement ---------- */

  function trouverPaiement(texte) {
    const t = ' ' + nettoyer(texte) + ' ';
    if (/ wave /.test(t)) return 'Wave';
    if (/ orange money | (par|avec|en|via|sur) orange | om | o m /.test(t)) return 'Orange Money';
    // « carte » seul = carte bancaire, sauf « carte de recharge », « carte sim »…
    if (/ carte(?! (de|d|sim|prepayee|recharge|cadeau|grise) )| visa | cb | mastercard /.test(t)) return 'Carte';
    if (/ liquide | cash | espece | especes | comptant | en main /.test(t)) return 'Liquide';
    return 'Non précisé';
  }

  /* ---------- 5. Trouver la catégorie ---------- */

  // Teste si un mot-clé (éventuellement en plusieurs mots) est dans la phrase,
  // au singulier ou au pluriel. Renvoie sa position, ou -1.
  function position(phrase, motCle) {
    const re = new RegExp('(^| )' + motCle.replace(/ /g, ' ') + '(s|x)?( |$)');
    const m = re.exec(phrase);
    return m ? m.index : -1;
  }

  // motsAppris : { "pain": "Nourriture/marché", ... } (les corrections de maman)
  function trouverCategorie(texte, motsAppris) {
    const phrase = nettoyer(texte);
    const scores = {};
    const premiere = {};
    function ajouter(cat, points, pos) {
      scores[cat] = (scores[cat] || 0) + points;
      if (!(cat in premiere) || pos < premiere[cat]) premiere[cat] = pos;
    }

    // a) ce que l'app a appris compte en premier (3 points par mot)
    if (motsAppris) {
      phrase.split(' ').forEach(function (mot, idx) {
        if (motsAppris[mot]) ajouter(motsAppris[mot], 3, idx);
      });
    }
    // b) les mots-clés : 1 point, 2 points pour une expression de plusieurs mots
    Object.keys(MOTS_CLES).forEach(function (cat) {
      MOTS_CLES[cat].forEach(function (motCle) {
        const pos = position(phrase, motCle);
        if (pos >= 0) ajouter(cat, motCle.indexOf(' ') >= 0 ? 2 : 1, pos);
      });
    });

    let meilleure = 'Autre', meilleurScore = 0;
    Object.keys(scores).forEach(function (cat) {
      const s = scores[cat];
      if (s > meilleurScore || (s === meilleurScore && premiere[cat] < premiere[meilleure])) {
        meilleure = cat; meilleurScore = s;
      }
    });
    return meilleure;
  }

  /* ---------- 6. Apprendre d'une correction ---------- */

  // Quand maman corrige la catégorie, on retient les mots « utiles » de sa phrase.
  function motsAApprendre(texte) {
    return nettoyer(texte).split(' ').filter(function (m) {
      return m.length >= 2 && !/^\d+$/.test(m) && !MOTS_VIDES.has(m) &&
             !(m in UNITES) && !(m in MULTIPLICATEURS);
    });
  }

  /* ---------- 7. La fonction principale ---------- */

  function analyser(texte, motsAppris) {
    return {
      montant: trouverMontant(texte),
      categorie: trouverCategorie(texte, motsAppris),
      paiement: trouverPaiement(texte)
    };
  }

  const Detection = {
    CATEGORIES, PAIEMENTS, analyser, trouverMontant, trouverCategorie,
    trouverPaiement, motsAApprendre, nettoyer
  };
  global.Detection = Detection;
  if (typeof module !== 'undefined' && module.exports) module.exports = Detection;
})(typeof window !== 'undefined' ? window : globalThis);
