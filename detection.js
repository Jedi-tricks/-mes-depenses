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

  // Les catégories sont rangées en GRANDES FAMILLES, chacune avec des sous-catégories.
  // Pour chaque sous-catégorie : la liste de ses mots-clés, SANS accents et en minuscules
  // (la phrase est « nettoyée » de la même façon avant la comparaison).
  // Un mot trouvé au pluriel (« tomates ») compte aussi.
  // Un « ! » devant un mot le rend plus fort (2 points au lieu d'1) : il l'emporte en cas de doute.
  // « _famille » : des mots qui désignent la famille sans préciser la sous-catégorie.
  const FAMILLES = {
    'Nourriture': {
      'Marché et courses': ['marche', 'courses', 'provisions', 'supermarche', 'carrefour', 'prosuma', 'legume',
        'tomate', 'oignon', 'piment', 'gombo', 'aubergine', 'banane', 'igname', 'manioc', 'huile', 'sucre',
        'lait', 'riz', 'pain', 'poisson', 'viande', 'poulet', 'boeuf', 'mouton', 'porc', 'sel', 'cube', 'maggi',
        'oeuf', 'fromage', 'yaourt', 'graine', 'arachide', 'feuille', 'fruit', 'mangue', 'ananas', 'papaye',
        'avocat', 'orange', 'thon', 'sardine', 'crevette', 'crabe', 'escargot', 'farine', 'spaghetti', 'pates',
        'macaroni', 'couscous', 'mil', 'mais', 'haricot', 'condiment', 'epice', 'vivriers', 'boucherie',
        'boulangerie', 'cafe', 'the'],
      'Repas dehors': ['garba', 'attieke', 'alloco', 'foutou', 'placali', 'kabato', 'choukouya', 'kedjenou',
        'claclo', 'tchep', 'restaurant', 'resto', 'maquis', 'dejeuner', 'diner', 'petit dejeuner', 'repas',
        'manger', 'sandwich', 'chawarma', 'pizza', 'poisson braise', 'poulet braise', 'soupe', 'beignet',
        'croissant', 'patisserie', 'glace', 'biscuit', 'bonbon', 'chocolat', 'gateau', 'brochette'],
      'Boissons': ['eau', 'jus', 'boisson', 'sucrerie', 'bissap', 'gnamakoudji', 'gingembre', 'degue', 'biere',
        'vin', 'coca', 'soda'],
      _famille: ['nourriture']
    },
    'Maison': {
      'Loyer': ['loyer', 'location', 'caution', 'bail'],
      'Électricité': ['cie', 'electricite', 'courant', 'lumiere', 'compteur', 'prepaye', 'facture de courant'],
      'Eau': ['sodeci', 'facture d eau'],
      'Gaz': ['gaz', 'bouteille de gaz', 'charbon'],
      'Ménage et entretien': ['menage', 'savon', 'detergent', 'javel', 'omo', 'eponge', 'balai', 'nettoyage',
        'servante', 'bonne', 'menagere', 'gardien', 'jardinier', 'insecticide', 'papier toilette',
        'papier hygienique'],
      'Équipement': ['meuble', 'ustensile', 'casserole', 'marmite', 'ampoule', 'matelas', 'drap', 'moustiquaire',
        'climatiseur', 'ventilateur', 'frigo', 'pile', 'bougie', 'television', 'tele'],
      _famille: ['facture', 'maison']
    },
    'Travaux': {
      'Main-d\'œuvre': ['macon', 'peintre', 'plombier', 'electricien', 'menuisier', 'soudeur', 'carreleur',
        'ouvrier', 'main d oeuvre', 'technicien', 'frigoriste', 'staffeur'],
      'Matériaux': ['ciment', 'sable', 'gravier', 'fer', 'brique', 'carreau', 'carrelage', 'peinture', 'tole',
        'bois', 'planche', 'quincaillerie', 'tuyau', 'robinet', 'fil electrique', 'serrure', 'porte', 'fenetre'],
      'Réparations': ['reparation', 'depannage', 'panne'],
      _famille: ['!travaux', '!chantier', 'renovation', 'construction']
    },
    'Transport': {
      'Taxi et Yango': ['taxi', 'yango', 'uber', 'heetch', 'bolt', 'course yango', 'course taxi', 'moto',
        'taxi moto', 'tricycle'],
      'Gbaka, woro-woro et bus': ['gbaka', 'woro woro', 'woro', 'bus', 'sotra', 'bateau', 'bateau bus', 'metro',
        'train', 'car', 'utb', 'gare', 'ticket', 'billet', 'avion'],
      'Carburant': ['carburant', 'essence', 'gasoil', 'station'],
      'Véhicule': ['vidange', 'garage', 'mecanicien', 'pneu', 'lavage voiture', 'voiture', 'parking', 'peage',
        'vignette', 'chauffeur', 'assurance voiture'],
      _famille: ['transport', 'deplacement']
    },
    'Téléphone et internet': {
      'Unités et appels': ['unite', 'credit', 'recharge', 'appel', 'telephone', 'credit telephone', 'puce', 'sim'],
      'Internet et data': ['forfait', 'data', 'internet', 'pass', 'pass internet', 'mega', 'wifi', 'box', 'fibre',
        'connexion'],
      'Abonnement télé': ['canal', 'canal plus', 'startimes', 'abonnement tele', 'abonnement'],
      _famille: ['mtn', 'moov']
    },
    'Famille': {
      'Aide et envois': ['aide', 'envoi', 'maman', 'papa', 'tantie', 'tonton', 'frere', 'soeur', 'parent',
        'belle famille', 'belle soeur', 'beau frere', 'cousin', 'cousine', 'mari', 'epoux', 'neveu', 'niece'],
      'Enfants et petits-enfants': ['enfant', 'fils', 'fille', 'petit fils', 'petite fille', 'petits enfants',
        'petit', 'bebe', 'couches'],
      'Cérémonies': ['!mariage', '!funerailles', '!deuil', '!obseques', '!bapteme', '!dot', 'naissance',
        'anniversaire', 'communion'],
      'Cadeaux': ['cadeau'],
      _famille: ['famille', 'visite']
    },
    'École': {
      'Scolarité': ['ecole', 'scolarite', 'frais scolaires', 'inscription', 'frais d inscription', 'cours',
        'cours du soir', 'repetiteur', 'universite', 'examen'],
      'Fournitures': ['fourniture', 'cahier', 'livre', 'stylo', 'cartable', 'uniforme', 'tenue scolaire'],
      'Cantine et transport scolaire': ['cantine', 'transport scolaire', 'gouter'],
      _famille: []
    },
    'Santé': {
      'Pharmacie': ['pharmacie', 'medicament', 'paracetamol', 'sirop', 'comprime', 'pansement', 'ordonnance'],
      'Consultation': ['docteur', 'medecin', 'clinique', 'hopital', 'chu', 'consultation', 'dentiste',
        'infirmier', 'infirmiere', 'kine', 'tradipraticien', 'lunettes', 'opticien', 'soins', 'piqure', 'vaccin'],
      'Analyses': ['analyse', 'labo', 'laboratoire', 'radio', 'echographie', 'scanner'],
      _famille: ['sante', 'palu', 'paludisme', 'tension', 'mutuelle', 'assurance maladie']
    },
    'Offrandes et dons': {
      'Église ou mosquée': ['eglise', 'mosquee', 'culte', 'messe', 'priere', 'pasteur', 'imam', 'temple'],
      'Dîme et quête': ['dime', 'quete', 'offrande', 'zakat', 'sadaka'],
      'Dons': ['don', 'charite', 'aumone', 'mendiant'],
      'Cotisations': ['cotisation', 'association', 'groupement', 'reunion'],
      _famille: []
    },
    'Perso': {
      'Beauté et coiffure': ['coiffure', 'coiffeur', 'coiffeuse', 'salon', 'tresse', 'meche', 'perruque', 'creme',
        'pommade', 'lait de toilette', 'parfum', 'maquillage', 'ongles', 'manucure', 'pedicure', 'beaute'],
      'Vêtements et pagnes': ['pagne', 'wax', 'tissu', 'vetement', 'habit', 'robe', 'boubou', 'chaussure',
        'sandale', 'sac', 'bijou', 'bijoux', 'montre', 'couture', 'couturier', 'couturiere', 'tailleur', 'pressing'],
      'Loisirs': ['cinema', 'journal', 'sortie', 'sport', 'loisir', 'hotel', 'voyage'],
      _famille: []
    },
    'Épargne et tontine': {
      'Tontine': ['!tontine'],
      'Épargne': ['!epargne', 'economies', 'mettre de cote', 'compte epargne'],
      _famille: []
    }
  };

  const CATEGORIES = Object.keys(FAMILLES).concat(['Autre']);
  const SOUS_CATEGORIES = {};
  CATEGORIES.forEach(function (f) {
    SOUS_CATEGORIES[f] = FAMILLES[f] ? Object.keys(FAMILLES[f]).filter(k => k !== '_famille') : [];
  });

  // Anciens noms (première version de l'app) -> nouveaux noms
  const ANCIENS_NOMS = { 'Nourriture/marché': 'Nourriture', 'Crédit et data': 'Téléphone et internet' };

  const PAIEMENTS = ['Liquide', 'Wave', 'Orange Money', 'Carte', 'Non précisé'];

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

  // motsAppris : { "brochettes": "Nourriture › Repas dehors", "pain": "Nourriture", ... }
  // (les corrections faites dans l'app). Renvoie { famille, sous } ; sous peut être null.
  function trouverCategorie(texte, motsAppris) {
    const phrase = nettoyer(texte);
    const scoresF = {}, premiereF = {}, scoresS = {};
    function ajouter(fam, sous, points, pos) {
      scoresF[fam] = (scoresF[fam] || 0) + points;
      if (!(fam in premiereF) || pos < premiereF[fam]) premiereF[fam] = pos;
      if (sous) {
        const cle = fam + '|' + sous;
        if (!scoresS[cle]) scoresS[cle] = { points: 0, pos: pos };
        scoresS[cle].points += points;
        if (pos < scoresS[cle].pos) scoresS[cle].pos = pos;
      }
    }

    // a) ce que l'app a appris compte en premier (3 points par mot)
    if (motsAppris) {
      phrase.split(' ').forEach(function (mot, idx) {
        const appris = motsAppris[mot];
        if (!appris) return;
        const morceaux = String(appris).split(' › ');
        const fam = ANCIENS_NOMS[morceaux[0]] || morceaux[0];
        if (FAMILLES[fam] || fam === 'Autre') ajouter(fam, morceaux[1] || null, 3, idx);
      });
    }
    // b) les mots-clés de chaque sous-catégorie
    Object.keys(FAMILLES).forEach(function (fam) {
      Object.keys(FAMILLES[fam]).forEach(function (sous) {
        FAMILLES[fam][sous].forEach(function (motCle) {
          const fort = motCle.charAt(0) === '!';
          const mot = fort ? motCle.slice(1) : motCle;
          const pos = position(phrase, mot);
          if (pos < 0) return;
          const points = (fort || mot.indexOf(' ') >= 0) ? 2 : 1;
          ajouter(fam, sous === '_famille' ? null : sous, points, pos);
        });
      });
    });

    let famille = 'Autre', meilleur = 0;
    Object.keys(scoresF).forEach(function (f) {
      const sc = scoresF[f];
      if (sc > meilleur || (sc === meilleur && premiereF[f] < premiereF[famille])) { famille = f; meilleur = sc; }
    });
    // La sous-catégorie : la mieux notée DANS la famille choisie
    let sous = null, meilleurS = 0, posS = Infinity;
    Object.keys(scoresS).forEach(function (cle) {
      const morceaux = cle.split('|');
      if (morceaux[0] !== famille) return;
      const v = scoresS[cle];
      if (v.points > meilleurS || (v.points === meilleurS && v.pos < posS)) { sous = morceaux[1]; meilleurS = v.points; posS = v.pos; }
    });
    return { famille: famille, sous: sous };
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
    const cat = trouverCategorie(texte, motsAppris);
    return {
      montant: trouverMontant(texte),
      categorie: cat.famille,
      sousCategorie: cat.sous,
      paiement: trouverPaiement(texte)
    };
  }

  const Detection = {
    CATEGORIES, SOUS_CATEGORIES, ANCIENS_NOMS, PAIEMENTS, analyser, trouverMontant, trouverCategorie,
    trouverPaiement, motsAApprendre, nettoyer
  };
  global.Detection = Detection;
  if (typeof module !== 'undefined' && module.exports) module.exports = Detection;
})(typeof window !== 'undefined' ? window : globalThis);
