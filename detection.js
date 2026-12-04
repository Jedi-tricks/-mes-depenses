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
      'Aide et envois': ['aide', 'envoi', 'transfert', 'envoye a', 'envoyer a', 'envoi a', 'maman', 'papa', 'tantie', 'tonton', 'frere', 'soeur', 'parent',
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
    },
    // Les frais d'un retrait ou d'un transfert Wave / Orange Money SONT des dépenses
    'Autre': {
      'Frais de transfert': ['frais', 'commission', 'frais de retrait', 'frais de transfert', 'frais d envoi',
        'frais de depot', 'frais wave', 'frais om', 'frais orange money'],
      _famille: []
    }
  };

  const CATEGORIES = Object.keys(FAMILLES);   // « Autre » est la dernière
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
    // « orange money » est un moyen de paiement, pas des oranges du marché : on l'écrit « om »
    const phrase = nettoyer(texte).replace(/(^| )orange money( |$)/g, '$1om$2');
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
      const egalite = sc === meilleur && (famille === 'Autre' || (f !== 'Autre' && premiereF[f] < premiereF[famille]));
      if (sc > meilleur || egalite) { famille = f; meilleur = sc; }
    });
    // La sous-catégorie : la mieux notée DANS la famille choisie
    let sous = null, meilleurS = 0, posS = Infinity;
    Object.keys(scoresS).forEach(function (cle) {
      const morceaux = cle.split('|');
      if (morceaux[0] !== famille) return;
      const v = scoresS[cle];
      if (v.points > meilleurS || (v.points === meilleurS && v.pos < posS)) { sous = morceaux[1]; meilleurS = v.points; posS = v.pos; }
    });
    return { famille: famille, sous: sous, trouve: meilleur > 0 };
  }

  /* ---------- 6. Apprendre d'une correction ---------- */

  // Quand maman corrige la catégorie, on retient les mots « utiles » de sa phrase.
  function motsAApprendre(texte) {
    return nettoyer(texte).split(' ').filter(function (m) {
      return m.length >= 2 && !/^\d+$/.test(m) && !MOTS_VIDES.has(m) &&
             !(m in UNITES) && !(m in MULTIPLICATEURS);
    });
  }

  /* ---------- 7. Dépôts et retraits (des « mouvements », pas des dépenses) ---------- */

  // Les comptes d'où l'argent peut venir ou aller
  const COMPTES = ['Wave', 'Orange Money', 'Banque ou autre'];

  // Renvoie 'depot', 'retrait', 'recu' ou null.
  // Quand elle retire 20 000 F de Wave, elle n'a rien dépensé : l'argent change de poche.
  // « Mon fils m'a envoyé 20 000 » : c'est de l'argent reçu, pas une dépense non plus.
  function trouverMouvement(texte) {
    const t = ' ' + nettoyer(texte) + ' ';
    // « 500 de frais de retrait » : les frais, eux, sont une vraie dépense
    if (/ (frais|commission|commissions) /.test(t)) return null;
    if (/ (recu|recue|recus|recues|j ai touche|m a envoye|m a envoyee|m ont envoye|m a donne|m a donnee|m ont donne|m a remis|m a rembourse|m a remboursee|m a transfere|m a fait un transfert) /.test(t)) return 'recu';
    if (/ (retrait|retraits|retire|retirer|retiree|retirees|retires) /.test(t)) return 'retrait';
    // « dépôt de pain » est une boulangerie, pas un dépôt d'argent
    if (/ (depot|depots|depose|deposer|deposee|deposes) /.test(t) &&
        !/ depot de (pain|gaz|bois|ciment|boisson|boissons|charbon) /.test(t)) return 'depot';
    const compte = '(mon |ma |le |du |de |d )?(compte )?(wave|om|orange money)';
    // « recharger mon Wave », « mis 5000 sur mon Wave » (mais pas « recharge 1000 unités par Wave »)
    if (new RegExp(' (recharge|recharger|rechargee|recharges) ' + compte + ' ').test(t)) return 'depot';
    if (new RegExp(' (mis|mise|mettre|remis|remettre|ajoute|ajouter|envoye|envoyer) .*sur ' + compte + ' ').test(t)) return 'depot';
    return null;
  }

  function trouverCompte(texte) {
    const p = trouverPaiement(texte);
    if (p === 'Wave' || p === 'Orange Money') return p;
    if (p === 'Carte' || / (banque|guichet|gab|distributeur) /.test(' ' + nettoyer(texte) + ' ')) return 'Banque ou autre';
    return null;
  }

  /* ---------- 8. Plusieurs dépenses dans une seule phrase ---------- */

  // « pain 500, taxi 1000 et unités 2000 » -> ["pain 500", "taxi 1000", "unités 2000"]
  // On coupe sur les virgules, « et », « puis », « ensuite ». Un morceau sans montant
  // (« pain et beurre 500 ») est recollé au suivant : ce n'est pas une dépense à part.
  function decouper(texte) {
    const brut = String(texte || '').replace(/(\d)[,.](\d{3})(?!\d)/g, '$1$2');   // « 3,000 » n'est pas une coupure
    const mots = brut.replace(/[,;]/g, ' , ').split(/\s+/).filter(Boolean);
    const enLettres = (m) => { const n = nettoyer(m); return n && !/^\d+$/.test(n) && estMotNombre(n); };
    const morceaux = [];
    let actuel = [], separateur = '';
    mots.forEach(function (mot, i) {
      const n = nettoyer(mot);
      let coupe = mot === ',' || n === 'puis' || n === 'ensuite' || n === 'et';
      // « vingt et un », « mille et cinq cents » : ce « et » relie deux nombres
      if (n === 'et' && i > 0 && i + 1 < mots.length && enLettres(mots[i - 1]) && enLettres(mots[i + 1])) coupe = false;
      if (!coupe) { actuel.push(mot); return; }
      if (actuel.length) {
        morceaux.push({ texte: actuel.join(' '), sep: separateur });
        actuel = []; separateur = mot;
      } else {
        // plusieurs coupures d'affilée (« , et puis ») : on les garde ensemble
        separateur = !separateur ? mot : mot === ',' ? separateur : separateur === ',' ? mot : separateur + ' ' + mot;
      }
    });
    if (actuel.length) morceaux.push({ texte: actuel.join(' '), sep: separateur });

    const coller = (a, b) => a + (b.sep === ',' ? ', ' : b.sep ? ' ' + b.sep + ' ' : ' ') + b.texte;
    const resultat = [];
    let enAttente = null;   // un morceau sans montant, qu'on recolle au suivant
    morceaux.forEach(function (m, i) {
      const texteM = enAttente ? coller(enAttente.texte, m) : m.texte;
      const sep = enAttente ? enAttente.sep : m.sep;
      enAttente = null;
      if (trouverMontant(texteM) === null) {
        if (i < morceaux.length - 1) { enAttente = { texte: texteM, sep: sep }; return; }
        // dernier morceau sans montant (« … et tout en liquide ») : on le recolle au précédent
        if (resultat.length) { const p = resultat[resultat.length - 1]; p.texte = coller(p.texte, { texte: texteM, sep: sep || ',' }); return; }
      }
      resultat.push({ texte: texteM, sep: sep });
    });
    return resultat.length ? resultat.map(m => m.texte) : [String(texte || '').trim()];
  }

  // « … tout en liquide », « tout payé par Wave » : un paiement pour toutes les dépenses
  function trouverPaiementGlobal(texte) {
    const m = nettoyer(texte).match(/(^| )(tout|tous|toutes)( .*)$/);
    if (!m) return null;
    const p = trouverPaiement(m[3]);
    return p === 'Non précisé' ? null : p;
  }

  /* ---------- 9. Les fonctions principales ---------- */

  // Une seule dépense (ou un seul mouvement)
  function analyser(texte, motsAppris) {
    const cat = trouverCategorie(texte, motsAppris);
    const r = {
      montant: trouverMontant(texte),
      categorie: cat.famille,
      sousCategorie: cat.sous,
      categorieTrouvee: cat.trouve,
      paiement: trouverPaiement(texte),
      type: 'depense'
    };
    const mvt = trouverMouvement(texte);
    if (mvt) {
      r.type = mvt; r.compte = trouverCompte(texte);
      // De l'argent reçu peut arriver en liquide (pas un dépôt ni un retrait)
      if (mvt === 'recu' && !r.compte && r.paiement === 'Liquide') r.compte = 'Liquide';
    }
    return r;
  }

  // Toute la phrase : renvoie une liste (une case par dépense ou mouvement)
  function analyserTout(texte, motsAppris) {
    const resultats = decouper(texte).map(function (morceau) {
      const r = analyser(morceau, motsAppris);
      r.texte = morceau;
      return r;
    });
    if (resultats.length === 1) { resultats[0].texte = String(texte).trim(); return resultats; }
    const global = trouverPaiementGlobal(texte);
    resultats.forEach(function (r) {
      if (r.type === 'depense' && r.paiement === 'Non précisé' && global) r.paiement = global;
      if (r.type !== 'depense' && !r.compte && (global === 'Wave' || global === 'Orange Money')) r.compte = global;
    });
    // « retrait 20000 sur Wave et 500 de frais » : les frais sont pris sur le même compte
    const mouvement = resultats.find(r => r.type !== 'depense' && (r.compte === 'Wave' || r.compte === 'Orange Money'));
    resultats.forEach(function (r) {
      if (mouvement && r.type === 'depense' && r.paiement === 'Non précisé' && r.sousCategorie === 'Frais de transfert') r.paiement = mouvement.compte;
    });
    return resultats;
  }

  const Detection = {
    CATEGORIES, SOUS_CATEGORIES, ANCIENS_NOMS, PAIEMENTS, COMPTES, analyser, analyserTout, decouper,
    trouverMontant, trouverCategorie, trouverPaiement, trouverMouvement, motsAApprendre, nettoyer
  };
  global.Detection = Detection;
  if (typeof module !== 'undefined' && module.exports) module.exports = Detection;
})(typeof window !== 'undefined' ? window : globalThis);
