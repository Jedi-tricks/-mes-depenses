/* =====================================================================
   app.js — ce qui RELIE tout : « quand on appuie ici, il se passe ça ».
   Il utilise detection.js (comprendre la phrase) et stockage.js (garder
   les dépenses sur le téléphone).
   ===================================================================== */
(function () {
  'use strict';

  /* ---------- Réglages d'affichage ---------- */

  // Une couleur et un pictogramme par catégorie
  const STYLE_CATEGORIE = {
    'Nourriture':            { emoji: '🍲', couleur: '#D9822B' },
    'Maison':                { emoji: '🏠', couleur: '#2F6B5A' },
    'Travaux':               { emoji: '🔨', couleur: '#8C6239' },
    'Transport':             { emoji: '🚕', couleur: '#E9A92B' },
    'Téléphone et internet': { emoji: '📱', couleur: '#3D6FA8' },
    'Famille':               { emoji: '👨‍👩‍👧', couleur: '#B5452B' },
    'École':                 { emoji: '🎒', couleur: '#2E86AB' },
    'Santé':                 { emoji: '💊', couleur: '#C2577A' },
    'Offrandes et dons':     { emoji: '🙏', couleur: '#9A7B2F' },
    'Perso':                 { emoji: '👗', couleur: '#7A5BA6' },
    'Épargne et tontine':    { emoji: '🐷', couleur: '#4C8C4A' },
    'Autre':                 { emoji: '✨', couleur: '#8A8174' }
  };
  const EMOJI_PAIEMENT = { 'Liquide': '💵', 'Wave': '🌊', 'Orange Money': '🟠', 'Carte': '💳', 'Non précisé': '❔' };
  const EMOJI_COMPTE = { 'Liquide': '💵', 'Wave': '🌊', 'Orange Money': '🟠', 'Banque ou autre': '🏦' };
  const EMOJI_TYPE = { 'Dépôt': '⬇️', 'Retrait': '⬆️', 'Argent reçu': '💰' };
  const NOM_TYPE = { depot: 'Dépôt', retrait: 'Retrait', recu: 'Argent reçu', ajustement: 'Correction du solde' };
  const TYPES_MOUVEMENT = ['Dépôt', 'Retrait', 'Argent reçu'];
  const typeDepuisNom = (v) => ({ 'Dépôt': 'depot', 'Retrait': 'retrait', 'Argent reçu': 'recu' }[v]);
  // L'argent reçu peut arriver en liquide ; un dépôt ou un retrait passe toujours par un compte
  const comptesPour = (type) => type === 'recu' ? ['Liquide'].concat(Detection.COMPTES) : Detection.COMPTES;
  // Les comptes dont l'app estime le solde (pas le liquide : personne ne compte ses billets au franc près)
  const COMPTES_SUIVIS = ['Wave', 'Orange Money'];
  // Interrupteur du suivi des soldes (décision du 2026-12-04) : éteint, l'app ne demande
  // aucun solde, ne pose aucune vérification et cache la carte « Mes comptes ».
  // Le code reste en place : on peut le rallumer en mettant true.
  const SOLDES_ACTIFS = false;

  /* ---------- Petits outils ---------- */

  const $ = (id) => document.getElementById(id);
  const ecrireF = (n) => (n || 0).toLocaleString('fr-FR').replace(/ | /g, ' ') + ' F';
  const echapper = (t) => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const memeJour = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  const heure = (iso) => new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  // « Nourriture › Repas dehors », ou seulement « Nourriture » s'il n'y a pas de sous-catégorie
  const libelleCat = (d) => d.categorie + (d.sousCategorie ? ' › ' + d.sousCategorie : '');
  // Un dépôt, un retrait ou une correction de solde n'est PAS une dépense : on ne le compte pas dans les totaux
  const estDepense = (d) => !d.type || d.type === 'depense';
  // Un mouvement : dépôt, retrait ou argent reçu (affiché en gris, hors des totaux)
  const estMouvement = (d) => d.type === 'depot' || d.type === 'retrait' || d.type === 'recu';
  const manque = (d, quoi) => (d.manque || []).indexOf(quoi) >= 0;
  const aCompleter = (d) => (d.manque || []).length > 0;
  function retirerManque(d, quoi) { d.manque = (d.manque || []).filter(m => m !== quoi); }
  const ton = (c) => c === 'Banque ou autre' ? 'ta banque' : 'ton ' + c;   // « ton Wave », « ton Orange Money »
  function pastille(cat) {
    const s = STYLE_CATEGORIE[cat] || STYLE_CATEGORIE.Autre;
    return '<span class="pastille" style="background:' + s.couleur + '22">' + s.emoji + '</span>';
  }

  /* ---------- L'état de l'app (ce qu'elle a en mémoire) ---------- */

  let depenses = [];        // toutes les dépenses, la plus récente d'abord
  let motsAppris = {};      // { "pain": "Nourriture/marché", ... }
  let derniere = null;      // la dépense qu'on vient d'enregistrer
  let groupe = null;        // les dépenses enregistrées ensemble (« pain 500 et taxi 1000 »)
  let recap = null;         // plusieurs dépenses comprises, pas encore enregistrées
  let verif = null;         // la vérification de solde affichée ({ compte, raison, etape })
  let moisAffiche = new Date(); moisAffiche.setDate(1);
  let minuterieConfirmation = null;
  let reglages = {};        // prénom, proche, astuces déjà vues… (gardés sur le téléphone)
  let modeEssai = false;    // pendant l'essai guidé, rien n'est enregistré

  /* ---------- Démarrage ---------- */

  async function demarrer() {
    $('date-du-jour').textContent = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
    depenses = await Stockage.toutes();
    motsAppris = await Stockage.lireReglage('motsAppris', {});
    await migrerAnciennesCategories();
    reglages = await Stockage.lireReglage('profil', {});
    Stockage.demanderStockagePermanent();
    afficherPrenom();
    afficherJour();
    brancherEvenements();
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
    if (!Reconnaissance) modeTexte('');

    // Ouverte depuis le raccourci « Dicter une dépense » : on écoute tout de suite
    if (!reglages.accueilFait) { ouvrirAccueil(); return; }
    verifierRappelCopie();
    proposerVerification([]);
    if (new URLSearchParams(location.search).has('dicter')) {
      history.replaceState(null, '', location.pathname);
      demarrerEcoute();
      if (session) session.mode = 'mainslibres';   // pas de doigt posé : on écoute jusqu'au tap
      // Si Chrome exige un tap d'abord, le bouton clignote doucement pour l'inviter
      setTimeout(() => { if (!session && !derniere) etatMicro('invite', MSG_REPOS); }, 800);
    }
  }

  // La 1re version avait 8 catégories à plat. On renomme les anciennes
  // (« Nourriture/marché » -> « Nourriture ») et on devine leur sous-catégorie.
  async function migrerAnciennesCategories() {
    const anciens = Detection.ANCIENS_NOMS;
    for (const d of depenses) {
      if (!(d.categorie in anciens) && 'sousCategorie' in d) continue;
      if (d.categorie in anciens) d.categorie = anciens[d.categorie];
      const devine = Detection.analyser(d.texte || '', motsAppris);
      d.sousCategorie = devine.categorie === d.categorie ? devine.sousCategorie : null;
      await Stockage.modifier(d);
    }
    let change = false;
    Object.keys(motsAppris).forEach(m => {
      const v = motsAppris[m], fam = String(v).split(' › ')[0];
      if (fam in anciens) { motsAppris[m] = anciens[fam]; change = true; }
    });
    if (change) await Stockage.ecrireReglage('motsAppris', motsAppris);
  }

  /* ---------- Écran « Aujourd'hui » ---------- */

  // Les lignes du jour : dépenses et mouvements (les corrections de solde restent cachées)
  function depensesDuJour() {
    const auj = new Date();
    return depenses.filter(d => d.type !== 'ajustement' && memeJour(new Date(d.date), auj));
  }

  function afficherJour(idsNouveaux) {
    const nouveaux = [].concat(idsNouveaux || []);
    const liste = depensesDuJour();
    const vraies = liste.filter(estDepense);
    const total = vraies.reduce((s, d) => s + d.montant, 0);
    $('bandeau-libelle').textContent = "Dépensé aujourd'hui";
    changerTotal(total);
    $('compte-jour').textContent = vraies.length ? vraies.length + (vraies.length > 1 ? ' dépenses' : ' dépense') : '';
    $('vide-jour').hidden = liste.length > 0;
    $('liste-jour').innerHTML = liste.map(d => ligneHTML(d, nouveaux.indexOf(d.id) >= 0)).join('');
  }

  function ligneHTML(d, nouvelle) {
    if (estMouvement(d)) {
      // Un mouvement est affiché en gris : ce n'est pas une dépense
      return '<li><button class="ligne mouvement' + (nouvelle ? ' nouvelle' : '') + '" data-id="' + d.id + '" type="button">' +
        '<span class="pastille pastille-mouvement" aria-hidden="true">' + (d.type === 'recu' ? '+' : '⇄') + '</span>' +
        '<span class="ligne-milieu"><p class="ligne-texte">' + NOM_TYPE[d.type] + (d.compte ? ' · ' + echapper(d.compte) : '') + '</p>' +
        '<p class="ligne-infos">' + heure(d.date) + ' · pas une dépense' + (aCompleter(d) ? ' · <span class="a-completer">❔ à compléter</span>' : '') + '</p></span>' +
        '<span class="ligne-montant">' + ecrireF(d.montant) + '</span></button></li>';
    }
    return '<li><button class="ligne' + (nouvelle ? ' nouvelle' : '') + '" data-id="' + d.id + '" type="button">' +
      pastille(d.categorie) +
      '<span class="ligne-milieu"><p class="ligne-texte">' + echapper(d.texte || d.categorie) + '</p>' +
      '<p class="ligne-infos">' + heure(d.date) + ' · ' +
        (manque(d, 'categorie') ? '' : echapper(d.sousCategorie || d.categorie) + ' · ') +
        (manque(d, 'paiement') ? '' : echapper(d.paiement)) +
        (aCompleter(d) ? '<span class="a-completer">❔ à compléter</span>' : '') + '</p></span>' +
      '<span class="ligne-montant">' + ecrireF(d.montant) + '</span></button></li>';
  }

  // Le gros total du bandeau « saute » légèrement quand il change
  function changerTotal(total) {
    const el = $('bandeau-total');
    const texte = ecrireF(total);
    if (el.textContent !== texte) {
      el.textContent = texte;
      el.classList.remove('saute'); void el.offsetWidth; el.classList.add('saute');
    }
  }

  /* ---------- Enregistrer une dépense ---------- */

  // Depuis le clavier (plan B)
  async function enregistrer(evenement) {
    evenement.preventDefault();
    const texte = $('texte').value.trim();
    if (!texte) { $('texte').focus(); toast('Écris ta dépense d\'abord'); return; }
    await traiterTexte(texte);
  }

  // Commun à la voix et au clavier : comprendre la phrase puis enregistrer
  async function traiterTexte(texte) {
    if (modeEssai) { afficherResultatEssai(texte, Detection.analyser(texte, motsAppris)); return; }
    const fiches = Detection.analyserTout(texte, motsAppris).map(versFiche);
    // Plusieurs dépenses dans la même phrase : on montre d'abord le récapitulatif
    if (fiches.length > 1) { recap = { texte: texte, fiches: fiches }; afficherRecap(); return; }
    const f = fiches[0];
    if (!f.montant) {
      // Pas de montant trouvé : on le demande avant d'enregistrer
      demanderMontant(texte, async (montant) => { f.montant = montant; await sauver([f]); });
      return;
    }
    await sauver([f]);
  }

  // Ce que la détection a compris -> la fiche qu'on garde sur le téléphone.
  // « manque » liste ce qu'il faudra lui demander (paiement, catégorie, compte).
  function versFiche(r) {
    // L'argent reçu est facultatif : on ne pose aucune question dessus
    if (r.type === 'recu') return { type: 'recu', texte: r.texte, montant: r.montant, compte: r.compte || null, manque: [] };
    if (r.type === 'depot' || r.type === 'retrait') {
      return { type: r.type, texte: r.texte, montant: r.montant, compte: r.compte || null, manque: r.compte ? [] : ['compte'] };
    }
    const f = { texte: r.texte, montant: r.montant, categorie: r.categorie, sousCategorie: r.sousCategorie, paiement: r.paiement, manque: [] };
    if (!r.categorieTrouvee) f.manque.push('categorie');
    if (r.paiement === 'Non précisé') f.manque.push('paiement');
    return f;
  }

  async function sauver(fiches, silencieux) {
    const enregistrees = [];
    const base = Date.now();
    for (let i = 0; i < fiches.length; i++) {
      // Quelques millisecondes d'écart : elles gardent l'ordre où elle les a dites
      const f = Object.assign({ date: new Date(base + i).toISOString() }, fiches[i]);
      const fiche = await Stockage.ajouter(f);
      depenses.unshift(fiche);
      enregistrees.push(fiche);
    }
    depenses.sort((a, b) => a.date < b.date ? 1 : -1);
    $('texte').value = '';
    $('texte').blur();
    if (navigator.vibrate) navigator.vibrate(30);
    afficherJour(enregistrees.map(f => f.id));
    if (silencieux) { toast(enregistrees.length + ' dépenses enregistrées'); return; }
    if (enregistrees.length === 1) {
      derniere = enregistrees[0]; groupe = null;
      afficherConfirmation(derniere);
      if (!aCompleter(derniere)) proposerVerification(enregistrees);
    } else {
      derniere = null; groupe = enregistrees;
      afficherConfirmationGroupe(enregistrees);
      proposerVerification(enregistrees);
    }
  }

  // Le bouton « Annuler » de la confirmation : on retire ce qu'on vient d'ajouter
  async function annulerDerniere() {
    const ids = groupe ? groupe.map(d => d.id) : [derniere.id];
    for (const id of ids) await Stockage.supprimer(id);
    depenses = depenses.filter(x => ids.indexOf(x.id) < 0);
    derniere = null; groupe = null;
    $('confirmation').hidden = true;
    afficherJour();
    toast(ids.length > 1 ? 'Dépenses annulées' : 'Annulé');
  }

  // Avant une nouvelle dictée, on range la carte. Un récapitulatif pas encore validé
  // est enregistré quand même (les cases « ❔ » resteront à compléter) : rien n'est perdu.
  function rangerConfirmation() {
    if (recap) { const r = recap; recap = null; sauver(r.fiches, true); }
    $('confirmation').hidden = true;
  }

  /* ---------- Plusieurs dépenses d'un coup : le récapitulatif ---------- */

  function afficherRecap() {
    const el = $('confirmation');
    const n = recap.fiches.length;
    const reste = recap.fiches.filter(aCompleter).length;
    el.innerHTML =
      '<div class="conf-entete">' +
        '<span class="recap-icone" aria-hidden="true">🧾</span>' +
        '<div><p class="conf-titre">J\'ai compris ' + n + ' dépenses</p><p class="conf-sous">Vérifie, puis enregistre</p></div>' +
      '</div>' +
      '<ul class="recap">' + recap.fiches.map((f, i) => {
        const mvt = estMouvement(f);
        const quoi = mvt ? '<span class="pastille pastille-mouvement" aria-hidden="true">' + (f.type === 'recu' ? '+' : '⇄') + '</span><span class="recap-nom"><strong>' + NOM_TYPE[f.type] + '</strong><small>pas une dépense</small></span>'
          : pastille(manque(f, 'categorie') ? 'Autre' : f.categorie) + '<span class="recap-nom"><strong>' +
            (manque(f, 'categorie') ? '❔ C\'est pour quoi ?' : echapper(f.sousCategorie || f.categorie)) + '</strong><small>« ' + echapper(f.texte) + ' »</small></span>';
        const qui = mvt
          ? (manque(f, 'compte') ? '❔ Quel compte ?' : f.compte ? EMOJI_COMPTE[f.compte] + ' ' + echapper(f.compte) : 'Compte ?')
          : (manque(f, 'paiement') ? '❔ Payé comment ?' : EMOJI_PAIEMENT[f.paiement] + ' ' + echapper(f.paiement));
        const champQui = mvt ? 'compte' : 'paiement';
        return '<li class="recap-ligne">' +
          '<button class="recap-quoi' + (manque(f, 'categorie') ? ' manque' : '') + '" data-i="' + i + '" data-champ="' + (mvt ? 'type' : 'categorie') + '" type="button">' + quoi + '</button>' +
          '<button class="recap-montant" data-i="' + i + '" data-champ="montant" type="button">' + ecrireF(f.montant) + '</button>' +
          '<button class="recap-qui' + (manque(f, champQui) ? ' manque' : '') + '" data-i="' + i + '" data-champ="' + champQui + '" type="button">' + qui + '</button>' +
          '</li>';
      }).join('') + '</ul>' +
      '<p class="conf-aide">' + (reste ? 'Touche les ❔ pour répondre, ou complète plus tard.' : 'Une erreur ? Touche la case à corriger.') + '</p>' +
      '<div class="actions"><button class="bouton bouton-principal recap-ok" type="button">Tout enregistrer</button></div>' +
      '<button class="lien lien-centre recap-une" type="button">En fait, c\'est une seule dépense</button>' +
      '<button class="conf-annuler recap-annuler" type="button">Annuler</button>';
    el.hidden = false;
    clearTimeout(minuterieConfirmation);   // pas de disparition automatique : elle doit valider
    setTimeout(() => el.scrollIntoView({ behavior: 'smooth', block: 'center' }), 150);
  }

  function clicRecap(e) {
    if (e.target.closest('.recap-ok')) { const r = recap; recap = null; sauver(r.fiches); return true; }
    if (e.target.closest('.recap-annuler')) { recap = null; $('confirmation').hidden = true; toast('Rien n\'a été enregistré'); return true; }
    if (e.target.closest('.recap-une')) {
      // Mauvais découpage : on garde toute la phrase comme une seule dépense
      const texte = recap.texte; recap = null;
      const f = versFiche(Object.assign(Detection.analyser(texte, motsAppris), { texte: texte }));
      if (!f.montant) demanderMontant(texte, async (m) => { f.montant = m; await sauver([f]); });
      else sauver([f]);
      return true;
    }
    const b = e.target.closest('[data-champ]');
    if (b && b.dataset.i !== undefined) {
      corrigerChamp(recap.fiches[Number(b.dataset.i)], b.dataset.champ, async () => { if (recap) afficherRecap(); });
      return true;
    }
    return false;
  }

  function afficherConfirmationGroupe(fiches) {
    const el = $('confirmation');
    const vraies = fiches.filter(estDepense);
    const reste = fiches.filter(aCompleter).length;
    el.innerHTML =
      '<div class="conf-entete">' +
        '<svg class="coche" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="20"/><path d="M12 20.5l5.5 5.5L28.5 15"/></svg>' +
        '<div><p class="conf-titre">' + fiches.length + (vraies.length === fiches.length ? ' dépenses' : ' lignes') + ' enregistrées</p><p class="conf-sous">C\'est gardé sur ton téléphone</p></div>' +
        '<button class="conf-fermer" type="button" aria-label="Fermer">×</button>' +
      '</div>' +
      '<p class="conf-total">Total dépensé : <strong>' + ecrireF(vraies.reduce((s, d) => s + d.montant, 0)) + '</strong></p>' +
      (reste ? '<p class="conf-aide">❔ ' + reste + (reste > 1 ? ' lignes sont' : ' ligne est') + ' à compléter : touche-les dans la liste ci-dessous, ou plus tard dans Suivi.</p>' : '') +
      '<button class="conf-annuler" type="button">Annuler tout</button>';
    el.hidden = false;
    el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
    relancerMinuterie();
  }

  /* ---------- La voix : appuyer et maintenir ---------- */
  // On utilise la reconnaissance vocale de Chrome (gratuite, sans compte).
  // Elle a besoin d'internet : Chrome envoie la voix à Google pour l'écrire en texte.
  //
  // Deux façons de parler :
  //  - « maintien »    : elle garde le doigt sur le micro, l'app écoute tant qu'il est posé,
  //                      même si elle fait des pauses. Elle relâche : c'est enregistré.
  //  - « mains libres » : un simple tap (doigt relâché tout de suite). L'app écoute
  //                      jusqu'au prochain tap, sans se couper pendant les pauses.

  const Reconnaissance = window.SpeechRecognition || window.webkitSpeechRecognition;
  const MSG_REPOS = 'Appuie et garde le doigt sur le micro pendant que tu parles';
  const DUREE_TAP = 500;          // en dessous (ms), un appui est un « tap »
  const DELAI_FIN = 700;          // on écoute encore un peu après le relâchement
  const DUREE_MAX = 120000;       // sécurité : 2 minutes maximum

  let session = null;             // l'enregistrement en cours (ou null)

  function etatMicro(classe, message) {
    const b = $('bouton-micro');
    b.classList.remove('ecoute', 'reflechit', 'invite');
    if (classe) b.classList.add(classe);
    b.setAttribute('aria-label', classe === 'ecoute' ? 'Termine l\'enregistrement' : 'Appuie pour parler');
    $('micro-etat').textContent = message;
  }

  function modeVoix() {
    $('formulaire').hidden = true;
    $('mode-voix').hidden = false;
    etatMicro('', MSG_REPOS);
  }

  function modeTexte(message) {
    arreterEcoute(true);
    $('mode-voix').hidden = true;
    $('formulaire').hidden = false;
    $('message-texte').textContent = message || '';
    $('lien-parler').hidden = !Reconnaissance;
    $('texte').focus();
  }

  // --- Ce qui se passe quand on pose / lève le doigt ---

  function doigtPose(e) {
    e.preventDefault();
    if (session && session.mode === 'mainslibres') { terminerEcoute(); return; }   // 2e tap : fini
    if (session) return;
    demarrerEcoute();
    if (session) session.appui = Date.now();
  }

  function doigtLeve() {
    if (!session || session.mode !== 'maintien' || !session.appui) return;
    if (Date.now() - session.appui < DUREE_TAP) {
      // Simple tap : on passe en mains libres, sans couper
      session.mode = 'mainslibres';
      if (session.ecoute) etatMicro('ecoute', 'Je t\'écoute… touche le micro quand tu as fini');
    } else {
      terminerEcoute();
    }
  }

  // Au clavier (accessibilité) : Entrée ou Espace = tap
  function toucheClavier(e) {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    if (session) { terminerEcoute(); return; }
    demarrerEcoute();
    if (session) session.mode = 'mainslibres';
  }

  // --- L'enregistrement ---

  function demarrerEcoute() {
    if (!Reconnaissance) { modeTexte('La dictée n\'est pas disponible sur ce navigateur. Écris ta dépense :'); return; }
    if (!navigator.onLine) { modeTexte('Pas de connexion internet pour la dictée. Écris ta dépense :'); return; }
    rangerConfirmation();
    session = {
      mode: 'maintien', actif: true, ecoute: false, debut: 0,
      textePrecedent: '', texteActuel: '', provisoire: '', rec: null, erreur: null
    };
    // Retour immédiat au toucher : elle voit tout de suite que quelque chose se passe
    etatMicro('reflechit', 'Un instant…');
    if (navigator.vibrate) navigator.vibrate(20);
    // Garde-fou : si le micro ne démarre pas en 4 secondes, on passe au clavier
    const s = session;
    s.garde = setTimeout(() => {
      if (session !== s || s.ecoute) return;
      arreterEcoute(true);
      modeTexte('Le micro ne répond pas sur ce téléphone. Écris ta dépense :');
    }, 4000);
    lancerReconnaissance(s);
  }

  // Lance (ou relance) la reconnaissance de Chrome pour la session en cours.
  // Chrome coupe parfois tout seul après un silence : tant que la session est
  // active, on relance et on garde le texte déjà dit.
  function lancerReconnaissance(s) {
    const rec = new Reconnaissance();
    rec.lang = 'fr-FR';
    rec.interimResults = true;   // affiche les mots pendant qu'elle parle
    rec.continuous = true;       // ne s'arrête PAS aux pauses
    rec.maxAlternatives = 1;
    s.rec = rec;

    rec.onstart = () => {
      if (session !== s) return;
      clearTimeout(s.garde);
      if (!s.ecoute) {
        s.ecoute = true;
        s.debut = Date.now();
        s.chrono = setInterval(() => afficherChrono(s), 250);
        s.limite = setTimeout(() => terminerEcoute(), DUREE_MAX);
        $('transcription').hidden = false;
      }
      etatMicro('ecoute', s.mode === 'mainslibres'
        ? 'Je t\'écoute… touche le micro quand tu as fini'
        : 'Je t\'écoute… relâche quand tu as fini');
      afficherTexteSession(s);
    };
    rec.onresult = (e) => {
      if (session !== s) return;
      let final = '', provisoire = '';
      for (let i = 0; i < e.results.length; i++) {
        if (e.results[i].isFinal) final += e.results[i][0].transcript + ' ';
        else provisoire += e.results[i][0].transcript;
      }
      s.texteActuel = final.trim();
      s.provisoire = provisoire.trim();
      afficherTexteSession(s);
    };
    rec.onerror = (e) => { s.erreur = e.error; };
    rec.onend = () => {
      if (session !== s) return;
      // On met de côté ce qui a été dit avec cette reconnaissance
      s.textePrecedent = [s.textePrecedent, s.texteActuel, s.provisoire].filter(Boolean).join(' ').trim();
      s.texteActuel = ''; s.provisoire = '';
      const bloquant = ['not-allowed', 'service-not-allowed', 'network', 'audio-capture'].indexOf(s.erreur) >= 0;
      if (s.actif && !bloquant) {
        s.erreur = null;
        setTimeout(() => { if (session === s && s.actif) try { lancerReconnaissance(s); } catch (err) { finirSession(s); } }, 150);
        return;
      }
      finirSession(s);
    };
    try { rec.start(); }
    catch (err) {
      clearTimeout(s.garde);
      session = null;
      modeTexte('Le micro n\'a pas pu démarrer. Écris ta dépense :');
    }
  }

  function afficherTexteSession(s) {
    const base = [s.textePrecedent, s.texteActuel].filter(Boolean).join(' ');
    $('transcription').innerHTML = (base || s.provisoire)
      ? echapper(base) + ' <span class="provisoire">' + echapper(s.provisoire) + '</span>'
      : '<span class="provisoire">…</span>';
  }

  function afficherChrono(s) {
    const sec = Math.floor((Date.now() - s.debut) / 1000);
    $('micro-chrono').textContent = Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
  }

  // Fin demandée (doigt relâché, 2e tap, durée max) : on écoute encore un tout
  // petit peu pour ne pas perdre les derniers mots, puis on arrête.
  function terminerEcoute() {
    const s = session;
    if (!s || !s.actif) return;
    s.actif = false;
    etatMicro('reflechit', 'C\'est noté…');
    if (navigator.vibrate) navigator.vibrate([20, 60, 20]);
    setTimeout(() => {
      if (session !== s) return;
      try { s.rec.stop(); } catch (err) { finirSession(s); }
    }, DELAI_FIN);
  }

  async function finirSession(s) {
    if (session !== s) return;
    session = null;
    clearTimeout(s.garde); clearTimeout(s.limite); clearInterval(s.chrono);
    $('micro-chrono').textContent = '';
    const texte = s.textePrecedent.trim();
    if (s.annule) { $('transcription').hidden = true; etatMicro('', MSG_REPOS); return; }
    if (s.erreur === 'not-allowed' || s.erreur === 'service-not-allowed') {
      etatMicro('', 'Autorise le micro pour dicter');
      $('transcription').hidden = true;
      toast('Touche « Autoriser » quand Chrome demande le micro');
      return;
    }
    if (s.erreur === 'network' && !texte) { modeTexte('Pas de connexion internet pour la dictée. Écris ta dépense :'); return; }
    if (!texte) {
      etatMicro('', 'Je n\'ai rien entendu. Garde le doigt appuyé pendant que tu parles');
      $('transcription').hidden = true;
      return;
    }
    etatMicro('reflechit', 'C\'est noté…');
    await traiterTexte(texte);
    $('transcription').hidden = true;
    etatMicro('', MSG_REPOS);
  }

  function arreterEcoute(annuler) {
    const s = session;
    if (!s) return;
    s.actif = false;
    s.annule = !!annuler;
    try { s.rec && s.rec.abort(); } catch (e) { /* rien */ }
    finirSession(s);
  }

  /* ---------- Carte de confirmation ---------- */

  // La question posée DANS la carte quand une information manque (une à la fois)
  function questionHTML(d) {
    const q = (d.manque || [])[0];
    if (!q) return '';
    if (q === 'categorie') {
      return '<div class="question" data-question="categorie"><p class="question-titre">C\'est pour quoi ?</p>' +
        boutonsChoix(Detection.CATEGORIES, null, true) + '</div>';
    }
    if (q === 'paiement') {
      return '<div class="question" data-question="paiement"><p class="question-titre">Payé comment ?</p>' +
        boutonsChoix(['Liquide', 'Wave', 'Orange Money', 'Carte'], null, false) +
        '<button class="lien lien-centre" data-valeur="Non précisé" type="button">Je ne sais plus</button></div>';
    }
    return '<div class="question" data-question="compte"><p class="question-titre">' +
      (d.type === 'retrait' ? 'Retiré d\'où ?' : d.type === 'recu' ? 'Reçu comment ?' : 'Déposé sur quel compte ?') + '</p>' +
      boutonsChoix(comptesPour(d.type), null, EMOJI_COMPTE) + '</div>';
  }

  function afficherConfirmation(d) {
    const el = $('confirmation');
    const question = questionHTML(d);
    const coche = '<svg class="coche" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="20"/><path d="M12 20.5l5.5 5.5L28.5 15"/></svg>';
    const puceMontant = '<button class="puce montant" data-champ="montant" type="button"><small>Montant <span class="crayon">✎ modifier</span></small><strong>' + ecrireF(d.montant) + '</strong></button>';
    if (estMouvement(d)) {
      el.innerHTML =
        '<div class="conf-entete">' + coche +
          '<div><p class="conf-titre">Noté comme ' + NOM_TYPE[d.type].toLowerCase() + '</p><p class="conf-sous">' + (d.type === 'recu' ? 'Ça ne compte pas dans tes dépenses' : 'Ce n\'est pas une dépense : ton argent change juste de poche') + '</p></div>' +
          '<button class="conf-fermer" type="button" aria-label="Fermer">×</button>' +
        '</div>' +
        '<div class="puces">' + puceMontant +
          '<button class="puce" data-champ="type" type="button"><small>Type</small><strong>' + EMOJI_TYPE[NOM_TYPE[d.type]] + ' ' + NOM_TYPE[d.type] + '</strong></button>' +
          '<button class="puce' + (manque(d, 'compte') ? ' manque' : '') + '" data-champ="compte" type="button"><small>Compte</small><strong>' +
            (d.compte ? EMOJI_COMPTE[d.compte] + ' ' + echapper(d.compte) : d.type === 'recu' ? 'Pas précisé' : '❔ À préciser') + '</strong></button>' +
        '</div>' + question +
        '<button class="lien lien-centre conf-convertir" type="button">C\'est une dépense, en fait</button>' +
        '<button class="conf-annuler" type="button">Annuler</button>';
    } else {
      el.innerHTML =
        '<div class="conf-entete">' + coche +
          '<div><p class="conf-titre">Enregistré</p><p class="conf-sous">C\'est gardé sur ton téléphone</p></div>' +
          '<button class="conf-fermer" type="button" aria-label="Fermer">×</button>' +
        '</div>' +
        '<div class="puces">' + puceMontant +
          '<button class="puce' + (manque(d, 'categorie') ? ' manque' : '') + '" data-champ="categorie" type="button"><small>Catégorie</small><strong>' +
            (manque(d, 'categorie') ? '❔ À préciser' : STYLE_CATEGORIE[d.categorie].emoji + ' ' + echapper(d.categorie)) + '</strong>' +
            (d.sousCategorie && !manque(d, 'categorie') ? '<span class="puce-sous">' + echapper(d.sousCategorie) + '</span>' : '') + '</button>' +
          '<button class="puce' + (manque(d, 'paiement') ? ' manque' : '') + '" data-champ="paiement" type="button"><small>Paiement</small><strong>' +
            (manque(d, 'paiement') ? '❔ À préciser' : EMOJI_PAIEMENT[d.paiement] + ' ' + echapper(d.paiement)) + '</strong></button>' +
        '</div>' +
        (question || astuce('corriger', 'Si quelque chose est faux, <strong>touche la case</strong> pour corriger. Je retiendrai pour la prochaine fois.')
          || '<p class="conf-aide">Une erreur ? Touche la case à corriger.</p>') +
        '<button class="conf-annuler" type="button">Annuler cette dépense</button>';
    }
    const dejaVisible = !el.hidden && el.dataset.id === d.id;
    el.dataset.id = d.id;
    el.hidden = false;
    if (!dejaVisible) {
      // On relance l'animation et on fait défiler l'écran pour qu'elle voie bien la carte
      el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
      setTimeout(() => el.scrollIntoView({ behavior: 'smooth', block: 'center' }), 150);
    }
    relancerMinuterie();
  }

  // Elle répond à la question de la carte : on complète la fiche, puis la question suivante
  async function repondre(d, question, valeur) {
    if (question === 'categorie') {
      d.categorie = valeur; d.sousCategorie = null;
      if (valeur !== 'Autre') await apprendre(d.texte, valeur);
    } else if (question === 'paiement') d.paiement = valeur;
    else if (question === 'compte') d.compte = valeur;
    retirerManque(d, question);
    if (navigator.vibrate) navigator.vibrate(15);
    await miseAJour(d);
    if (!aCompleter(d)) proposerVerification([d]);
  }

  // « C'est une dépense, en fait » : un mouvement mal compris redevient une dépense
  async function enDepense(d) {
    const r = Detection.analyser(d.texte, motsAppris);
    delete d.type; delete d.compte;
    Object.assign(d, versFiche(Object.assign(r, { type: 'depense', texte: d.texte, montant: d.montant })));
    await miseAJour(d);
    toast('C\'est noté comme une dépense');
  }

  function relancerMinuterie() {
    clearTimeout(minuterieConfirmation);
    // Une question en attente laisse plus de temps pour répondre
    const attente = derniere && aCompleter(derniere) ? 60000 : 20000;
    minuterieConfirmation = setTimeout(() => { if (!recap) $('confirmation').hidden = true; }, attente);
  }

  /* ---------- Feuille du bas (modifier, choisir) ---------- */

  function ouvrirFeuille(html) {
    $('feuille').innerHTML = '<div class="poignee"></div><button class="feuille-fermer" type="button" aria-label="Fermer">×</button>' + html;
    $('feuille').querySelector('.feuille-fermer').addEventListener('click', fermerFeuille);
    $('feuille').hidden = false;
    $('voile').hidden = false;
    clearTimeout(minuterieConfirmation);
  }
  function fermerFeuille() {
    $('feuille').hidden = true;
    $('voile').hidden = true;
    if (!$('confirmation').hidden) relancerMinuterie();
  }

  // Une grille de gros boutons. mode : true = pastille de catégorie, sinon un objet d'emojis
  // (par défaut ceux des moyens de paiement)
  function boutonsChoix(liste, actuel, mode) {
    const emojis = mode && mode !== true ? mode : EMOJI_PAIEMENT;
    return '<div class="choix">' + liste.map(v =>
      '<button type="button" data-valeur="' + echapper(v) + '" class="' + (v === actuel ? 'choisi' : '') + '">' +
      (mode === true ? pastille(v) : '<span aria-hidden="true">' + emojis[v] + '</span>') + echapper(v) + '</button>'
    ).join('') + '</div>';
  }

  // Une feuille avec une liste de choix ; le choix est passé à « suite »
  function feuilleChoix(titre, d, liste, actuel, mode, suite) {
    ouvrirFeuille('<h3>' + titre + '</h3><p class="sous">« ' + echapper(d.texte) + ' »</p>' + boutonsChoix(liste, actuel, mode));
    $('feuille').querySelectorAll('.choix button').forEach(b => b.addEventListener('click', async () => {
      fermerFeuille();
      await suite(b.dataset.valeur);
    }));
  }

  // Changer un seul champ (depuis la carte de confirmation ou le récapitulatif).
  // « apres » : ce qu'on fait ensuite (par défaut : enregistrer la modification).
  function corrigerChamp(d, champ, apres) {
    apres = apres || miseAJour;
    if (champ === 'montant') {
      demanderMontant(d.texte, async (m) => { d.montant = m; await apres(d); }, d.montant);
      return;
    }
    if (champ === 'categorie') { choisirCategorie(d, apres); return; }
    if (champ === 'type') {
      feuilleChoix('C\'est quoi ?', d, TYPES_MOUVEMENT, NOM_TYPE[d.type], EMOJI_TYPE, async (v) => {
        d.type = typeDepuisNom(v);
        // Le liquide n'est possible que pour de l'argent reçu ; l'argent reçu ne demande rien
        if (d.type !== 'recu' && d.compte === 'Liquide') d.compte = null;
        if (d.type === 'recu') retirerManque(d, 'compte');
        else if (!d.compte && !manque(d, 'compte')) d.manque = (d.manque || []).concat('compte');
        await apres(d);
      });
      return;
    }
    if (champ === 'compte') {
      feuilleChoix('Quel compte ?', d, comptesPour(d.type), d.compte, EMOJI_COMPTE, async (v) => {
        d.compte = v; retirerManque(d, 'compte'); await apres(d);
      });
      return;
    }
    feuilleChoix('Payé comment ?', d, Detection.PAIEMENTS, manque(d, 'paiement') ? null : d.paiement, false, async (v) => {
      d.paiement = v; retirerManque(d, 'paiement'); await apres(d);
    });
  }

  // Corriger la catégorie en deux temps : 1) la grande famille (déjà enregistrée
  // dès ce tap), 2) si elle veut, la sous-catégorie. Elle peut s'arrêter à l'étape 1.
  function choisirCategorie(d, apres) {
    apres = apres || miseAJour;
    ouvrirFeuille('<h3>Quelle catégorie ?</h3>' +
      '<p class="sous">« ' + echapper(d.texte) + ' »</p>' + boutonsChoix(Detection.CATEGORIES, manque(d, 'categorie') ? null : d.categorie, true));
    $('feuille').querySelectorAll('.choix button').forEach(b => b.addEventListener('click', async () => {
      const famille = b.dataset.valeur;
      if (famille !== d.categorie || manque(d, 'categorie')) {
        d.categorie = famille; d.sousCategorie = null;
        retirerManque(d, 'categorie');
        await apprendre(d.texte, famille);
        await apres(d);
      }
      const sous = Detection.SOUS_CATEGORIES[famille] || [];
      if (!sous.length) { fermerFeuille(); return; }
      ouvrirFeuille('<h3>' + STYLE_CATEGORIE[famille].emoji + ' ' + echapper(famille) + '</h3>' +
        '<p class="sous">Tu veux préciser ? (facultatif)</p>' +
        '<div class="choix-sous">' + sous.map(sc => '<button type="button" data-valeur="' + echapper(sc) + '" class="' +
          (sc === d.sousCategorie ? 'choisi' : '') + '">' + echapper(sc) + '</button>').join('') + '</div>' +
        '<div class="actions"><button id="sans-precision" class="bouton bouton-secondaire" type="button">C\'est bon comme ça</button></div>');
      $('feuille').querySelectorAll('.choix-sous button').forEach(bs => bs.addEventListener('click', async () => {
        d.sousCategorie = bs.dataset.valeur;
        await apprendre(d.texte, famille + ' › ' + d.sousCategorie);
        fermerFeuille();
        await apres(d);
      }));
      $('sans-precision').addEventListener('click', fermerFeuille);
    }));
  }

  function demanderMontant(texte, suite, valeur) {
    ouvrirFeuille('<h3>Combien as-tu payé ?</h3><p class="sous">« ' + echapper(texte) + ' »</p>' +
      '<input id="champ-montant" class="champ-montant" inputmode="numeric" pattern="[0-9]*" placeholder="0" value="' + (valeur || '') + '">' +
      '<div class="actions"><button id="ok-montant" class="bouton bouton-principal" type="button">Valider</button></div>');
    const champ = $('champ-montant');
    setTimeout(() => champ.focus(), 250);
    const valider = () => {
      const m = parseInt(champ.value.replace(/\D/g, ''), 10);
      if (!m) { champ.focus(); return; }
      fermerFeuille();
      suite(m);
    };
    $('ok-montant').addEventListener('click', valider);
    champ.addEventListener('keydown', e => { if (e.key === 'Enter') valider(); });
  }

  // Fiche complète : montant, catégorie, paiement, texte, et Supprimer
  function ouvrirModification(d) {
    if (estMouvement(d)) { ouvrirModificationMouvement(d); return; }
    let toucheCat = false, touchePai = false;
    let categorie = d.categorie, sousCategorie = d.sousCategorie || null, paiement = d.paiement;
    const boutonsSous = (fam) => (Detection.SOUS_CATEGORIES[fam] || []).map(sc =>
      '<button type="button" data-valeur="' + echapper(sc) + '" class="' + (sc === sousCategorie ? 'choisi' : '') + '">' + echapper(sc) + '</button>').join('');
    ouvrirFeuille(
      '<h3>Modifier la dépense</h3>' +
      '<p class="sous">' + new Date(d.date).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }) + ' à ' + heure(d.date) + '</p>' +
      '<label for="m-montant">Montant (F)</label>' +
      '<input id="m-montant" class="champ-montant" inputmode="numeric" pattern="[0-9]*" value="' + d.montant + '">' +
      '<label>Catégorie' + (manque(d, 'categorie') ? ' <span class="a-completer">❔ à choisir</span>' : '') + '</label><div id="m-cat">' + boutonsChoix(Detection.CATEGORIES, manque(d, 'categorie') ? null : categorie, true) + '</div>' +
      '<div id="m-sous" class="choix-sous">' + boutonsSous(categorie) + '</div>' +
      '<label>Paiement' + (manque(d, 'paiement') ? ' <span class="a-completer">❔ à choisir</span>' : '') + '</label><div id="m-pai">' + boutonsChoix(Detection.PAIEMENTS, manque(d, 'paiement') ? null : paiement, false) + '</div>' +
      '<label for="m-texte">Ce que tu as dit</label><textarea id="m-texte" rows="2">' + echapper(d.texte) + '</textarea>' +
      '<div class="actions">' +
        '<button id="m-ok" class="bouton bouton-principal" type="button">Enregistrer les changements</button>' +
        '<button id="m-suppr" class="bouton bouton-danger" type="button">Supprimer cette dépense</button>' +
      '</div>');
    const choisir = (idBloc, setter) => $(idBloc).querySelectorAll('button').forEach(b => b.addEventListener('click', () => {
      $(idBloc).querySelectorAll('button').forEach(x => x.classList.remove('choisi'));
      b.classList.add('choisi'); setter(b.dataset.valeur);
    }));
    const brancherSous = () => $('m-sous').querySelectorAll('button').forEach(b => b.addEventListener('click', () => {
      const deja = b.classList.contains('choisi');
      $('m-sous').querySelectorAll('button').forEach(x => x.classList.remove('choisi'));
      if (!deja) b.classList.add('choisi');
      sousCategorie = deja ? null : b.dataset.valeur;   // un 2e tap enlève la précision
    }));
    choisir('m-cat', v => {
      if (v !== categorie) sousCategorie = null;
      categorie = v; toucheCat = true;
      $('m-sous').innerHTML = boutonsSous(v);
      brancherSous();
    });
    brancherSous();
    choisir('m-pai', v => { paiement = v; touchePai = true; });
    $('m-ok').addEventListener('click', async () => {
      const m = parseInt($('m-montant').value.replace(/\D/g, ''), 10);
      if (!m) { $('m-montant').focus(); return; }
      const texte = $('m-texte').value.trim() || d.texte;
      if (categorie !== d.categorie || sousCategorie !== (d.sousCategorie || null))
        await apprendre(texte, categorie + (sousCategorie ? ' › ' + sousCategorie : ''));
      Object.assign(d, { montant: m, categorie: categorie, sousCategorie: sousCategorie, paiement: paiement, texte: texte });
      if (toucheCat) retirerManque(d, 'categorie');
      if (touchePai) retirerManque(d, 'paiement');
      fermerFeuille();
      await miseAJour(d);
      toast('Modification enregistrée');
    });
    brancherSuppression(d);
  }

  // Supprimer demande une 2e confirmation, pour éviter les erreurs
  function brancherSuppression(d) {
    $('m-suppr').addEventListener('click', async (e) => {
      const b = e.currentTarget;
      if (!b.classList.contains('confirmer')) { b.classList.add('confirmer'); b.textContent = 'Oui, supprimer'; return; }
      await Stockage.supprimer(d.id);
      depenses = depenses.filter(x => x.id !== d.id);
      if (derniere && derniere.id === d.id) { derniere = null; $('confirmation').hidden = true; }
      fermerFeuille();
      rafraichir();
      toast('Supprimé');
    });
  }

  // La fiche d'un dépôt ou d'un retrait
  function ouvrirModificationMouvement(d) {
    let type = d.type, compte = d.compte;
    ouvrirFeuille(
      '<h3>' + (d.type === 'recu' ? 'Modifier l\'argent reçu' : 'Modifier le ' + NOM_TYPE[d.type].toLowerCase()) + '</h3>' +
      '<p class="sous">' + new Date(d.date).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }) + ' à ' + heure(d.date) + ' · pas une dépense</p>' +
      '<label for="m-montant">Montant (F)</label>' +
      '<input id="m-montant" class="champ-montant" inputmode="numeric" pattern="[0-9]*" value="' + d.montant + '">' +
      '<label>Type</label><div id="m-type">' + boutonsChoix(TYPES_MOUVEMENT, NOM_TYPE[type], EMOJI_TYPE) + '</div>' +
      '<label>Compte' + (manque(d, 'compte') ? ' <span class="a-completer">❔ à choisir</span>' : '') + '</label><div id="m-compte">' + boutonsChoix(comptesPour('recu'), compte, EMOJI_COMPTE) + '</div>' +
      '<label for="m-texte">Ce que tu as dit</label><textarea id="m-texte" rows="2">' + echapper(d.texte) + '</textarea>' +
      '<div class="actions">' +
        '<button id="m-ok" class="bouton bouton-principal" type="button">Enregistrer les changements</button>' +
        '<button id="m-depense" class="bouton bouton-secondaire" type="button">C\'est une dépense, en fait</button>' +
        '<button id="m-suppr" class="bouton bouton-danger" type="button">Supprimer</button>' +
      '</div>');
    const choisir = (idBloc, setter) => $(idBloc).querySelectorAll('button').forEach(b => b.addEventListener('click', () => {
      $(idBloc).querySelectorAll('button').forEach(x => x.classList.remove('choisi'));
      b.classList.add('choisi'); setter(b.dataset.valeur);
    }));
    choisir('m-type', v => { type = typeDepuisNom(v); });
    choisir('m-compte', v => { compte = v; });
    $('m-ok').addEventListener('click', async () => {
      const m = parseInt($('m-montant').value.replace(/\D/g, ''), 10);
      if (!m) { $('m-montant').focus(); return; }
      // Le liquide n'est possible que pour de l'argent reçu
      if (type !== 'recu' && compte === 'Liquide') compte = null;
      Object.assign(d, { montant: m, type: type, compte: compte, texte: $('m-texte').value.trim() || d.texte });
      if (compte || type === 'recu') retirerManque(d, 'compte');
      fermerFeuille();
      await miseAJour(d);
      toast('Modification enregistrée');
    });
    $('m-depense').addEventListener('click', async () => {
      d.texte = $('m-texte').value.trim() || d.texte;
      fermerFeuille();
      await enDepense(d);
    });
    brancherSuppression(d);
  }

  async function miseAJour(d) {
    await Stockage.modifier(d);
    if (derniere && derniere.id === d.id && !$('confirmation').hidden) afficherConfirmation(d);
    rafraichir();
  }

  // L'app retient la correction : la prochaine fois, ces mots iront dans la bonne catégorie
  async function apprendre(texte, categorie) {
    Detection.motsAApprendre(texte).forEach(m => { motsAppris[m] = categorie; });
    await Stockage.ecrireReglage('motsAppris', motsAppris);
  }

  /* ---------- Les soldes Wave et Orange Money ---------- */
  // L'app ne voit pas ses comptes. Elle ESTIME le solde : le solde qu'elle a donné,
  // plus les dépôts, moins les retraits et les dépenses payées avec ce compte.
  // Puis elle lui demande de temps en temps de vérifier dans son app Wave ou Orange Money.
  //
  // reglages.comptes = { Wave: { solde, depuis, verifie, passe, reverifier, repousse }, ... }
  //   solde / depuis : le solde qu'elle a vu, et quand (tout ce qui est noté APRÈS compte)
  //   verifie        : la dernière fois qu'elle a vérifié
  //   passe          : elle a préféré ne pas donner son solde
  //   reverifier     : elle a oublié quelque chose ; on revérifie après sa prochaine dépense
  //   repousse       : « Plus tard » (on ne redemande pas avant le lendemain)

  const UN_JOUR = 86400000;
  const comptes = () => (reglages.comptes = reglages.comptes || {});
  const suivi = (c) => { const i = comptes()[c]; return i && typeof i.solde === 'number' ? i : null; };

  function soldeEstime(c) {
    const info = suivi(c);
    if (!info) return null;
    let s = info.solde;
    depenses.forEach(d => {
      if (d.date <= info.depuis) return;
      if (d.type === 'depot' && d.compte === c) s += d.montant;
      else if (d.type === 'retrait' && d.compte === c) s -= d.montant;
      else if (estDepense(d) && d.paiement === c) s -= d.montant;
    });
    return s;
  }

  // Doit-on poser une question sur un compte ? Renvoie { compte, raison } ou null.
  function verificationAFaire(fiches) {
    const repousse = (info) => info.repousse && Date.now() - new Date(info.repousse) < UN_JOUR;
    const concerne = (c) => fiches.some(f => (estMouvement(f) ? f.compte : f.paiement) === c);
    for (const c of COMPTES_SUIVIS) {
      const info = comptes()[c];
      // 1re fois qu'elle parle de ce compte : on demande le solde de départ
      if (!info) { if (concerne(c)) return { compte: c, raison: 'depart' }; continue; }
      if (!suivi(c)) continue;
      // Un solde négatif est impossible : il manque sûrement un dépôt
      if (soldeEstime(c) < 0 && !repousse(info)) return { compte: c, raison: 'negatif' };
      if (info.reverifier && concerne(c)) return { compte: c, raison: 'verifier' };
      // Juste après un dépôt ou un retrait : elle vient de regarder son compte
      if (fiches.some(f => estMouvement(f) && f.compte === c)) return { compte: c, raison: 'verifier' };
    }
    // Sinon, une fois par semaine au maximum, s'il y a eu du mouvement depuis
    for (const c of COMPTES_SUIVIS) {
      const info = suivi(c);
      if (!info) continue;
      if (Date.now() - new Date(info.verifie) < 7 * UN_JOUR) continue;
      if (repousse(info)) continue;
      const activite = depenses.some(d => d.date > info.verifie && ((estMouvement(d) ? d.compte : estDepense(d) && d.paiement) === c));
      if (activite) return { compte: c, raison: 'semaine' };
    }
    return null;
  }

  function proposerVerification(fiches) {
    if (!SOLDES_ACTIFS) return;
    if (modeEssai || (verif && !$('carte-compte').hidden)) return;
    const v = verificationAFaire(fiches || []);
    if (!v) return;
    verif = Object.assign(v, { etape: v.raison === 'negatif' ? 'montant' : 'question', cible: $('carte-compte') });
    afficherVerif();
  }

  // Ouvert depuis Suivi (« Vérifier », « Ajouter mon solde ») : dans la feuille du bas
  function verifierDepuisSuivi(c) {
    ouvrirFeuille('<div id="verif-feuille" class="verif"></div>');
    const negatif = suivi(c) && soldeEstime(c) < 0;
    verif = { compte: c, raison: !suivi(c) ? 'depart' : negatif ? 'negatif' : 'manuel', etape: negatif ? 'montant' : 'question', cible: $('verif-feuille') };
    afficherVerif();
  }

  function afficherVerif() {
    const v = verif, c = v.compte, emoji = EMOJI_COMPTE[c];
    const estime = soldeEstime(c);
    const champ = '<input id="champ-solde" class="champ-montant" inputmode="numeric" pattern="[0-9]*" placeholder="0">';
    let html = '';
    if (v.raison === 'depart') {
      html = '<p class="verif-titre">' + emoji + ' <strong>Combien as-tu sur ' + ton(c) + ' en ce moment ?</strong></p>' +
        '<p class="verif-texte">Regarde dans ton app ' + c + '. Je pourrai ensuite te dire combien il te reste.</p>' + champ +
        '<div class="verif-actions"><button class="bouton bouton-principal" data-action="depart" type="button">Valider</button>' +
        '<button class="lien" data-action="passer" type="button">Passer</button></div>';
    } else if (v.etape === 'question') {
      html = '<p class="verif-titre">' + emoji + ' <strong>Vérifions ' + ton(c) + '.</strong></p>' +
        '<p class="verif-texte">D\'après mes calculs, il te reste environ <strong>' + ecrireF(estime) + '</strong>. C\'est ce que tu vois dans ton app ' + c + ' ?</p>' +
        '<div class="verif-actions"><button class="bouton bouton-principal" data-action="oui" type="button">Oui, c\'est bon</button>' +
        '<button class="bouton bouton-secondaire" data-action="non" type="button">Non, j\'ai autre chose</button></div>' +
        (v.raison === 'semaine' ? '<button class="lien lien-centre" data-action="plus-tard" type="button">Plus tard</button>' : '');
    } else if (v.etape === 'montant') {
      html = '<p class="verif-titre">' + emoji + ' <strong>' + (v.raison === 'negatif'
          ? 'Ton ' + c + ' serait à ' + ecrireF(estime) + ' : c\'est impossible.'
          : 'Combien vois-tu dans ton app ' + c + ' ?') + '</strong></p>' +
        (v.raison === 'negatif' ? '<p class="verif-texte">Il manque sûrement un dépôt. Combien vois-tu dans ton app ' + c + ' ?</p>' : '') + champ +
        '<div class="verif-actions"><button class="bouton bouton-principal" data-action="montant" type="button">Valider</button>' +
        (v.raison === 'negatif' ? '<button class="lien" data-action="plus-tard" type="button">Plus tard</button>' : '') + '</div>';
    } else if (v.etape === 'ecart') {
      const ecart = v.vu - estime;
      html = '<p class="verif-titre">' + emoji + ' <strong>Il y a ' + ecrireF(Math.abs(ecart)) + ' de différence.</strong></p>' +
        '<p class="verif-texte">Il y a peut-être ' + (ecart < 0 ? 'une dépense oubliée' : 'un dépôt oublié') + '.</p>' +
        '<div class="verif-actions"><button class="bouton bouton-principal" data-action="ajouter" type="button">Ajouter maintenant</button>' +
        '<button class="bouton bouton-secondaire" data-action="corriger" type="button">Non, corrige juste le solde</button></div>';
    }
    v.cible.innerHTML = html;
    v.cible.hidden = false;
    v.cible.onclick = clicVerif;
    const saisie = v.cible.querySelector('#champ-solde');
    if (saisie) saisie.addEventListener('keydown', e => { if (e.key === 'Enter') clicVerif({ target: v.cible.querySelector('[data-action="depart"], [data-action="montant"]') }); });
  }

  async function finirVerif(message) {
    const v = verif; verif = null;
    if (v.cible.id === 'carte-compte') { v.cible.hidden = true; v.cible.innerHTML = ''; }
    else { fermerFeuille(); }
    await sauverReglages();
    rafraichir();
    if (message) toast(message);
  }

  async function clicVerif(e) {
    const b = e.target && e.target.closest('[data-action]');
    if (!b || !verif) return;
    const v = verif, c = v.compte, info = comptes()[c] || {};
    const maintenant = new Date().toISOString();
    const lireSolde = () => {
      const champ = v.cible.querySelector('#champ-solde');
      const t = champ.value.replace(/\D/g, '');
      if (t === '') { champ.focus(); return null; }
      return parseInt(t, 10);
    };
    switch (b.dataset.action) {
      case 'depart': {
        const s = lireSolde(); if (s === null) return;
        comptes()[c] = { solde: s, depuis: maintenant, verifie: maintenant };
        return finirVerif('C\'est noté pour ' + ton(c));
      }
      case 'passer':
        comptes()[c] = { passe: true };
        return finirVerif('Tu pourras le faire dans Suivi');
      case 'oui':
        Object.assign(info, { verifie: maintenant, reverifier: false, repousse: null });
        return finirVerif('Merci, tout est juste !');
      case 'non':
        v.etape = 'montant'; afficherVerif();
        setTimeout(() => { const ch = v.cible.querySelector('#champ-solde'); if (ch) ch.focus(); }, 100);
        return;
      case 'plus-tard':
        info.repousse = maintenant;
        return finirVerif();
      case 'montant': {
        const s = lireSolde(); if (s === null) return;
        if (s === soldeEstime(c)) { Object.assign(info, { verifie: maintenant, reverifier: false }); return finirVerif('Merci, tout est juste !'); }
        v.vu = s; v.etape = 'ecart'; afficherVerif();
        return;
      }
      case 'ajouter':
        // Elle dicte ce qu'elle a oublié ; on revérifiera juste après
        info.reverifier = true;
        await finirVerif();
        montrerEcran('jour');
        if (Reconnaissance) etatMicro('invite', 'Dis ce que tu as oublié, puis on revérifie ' + ton(c));
        else modeTexte('Écris ce que tu as oublié, puis on revérifie ' + ton(c) + ' :');
        return;
      case 'corriger': {
        // On garde une trace de l'écart (visible dans la copie envoyée), puis on repart du bon solde
        const estime = soldeEstime(c);
        const fiche = await Stockage.ajouter({ type: 'ajustement', compte: c, montant: v.vu - estime,
          texte: 'Solde ' + c + ' corrigé : estimé ' + ecrireF(estime) + ', vu ' + ecrireF(v.vu) });
        depenses.unshift(fiche);
        comptes()[c] = { solde: v.vu, depuis: new Date().toISOString(), verifie: new Date().toISOString() };
        return finirVerif('Solde corrigé');
      }
    }
  }

  // La carte « Mes comptes » de l'écran Suivi
  function afficherComptes() {
    $('comptes').closest('.carte').hidden = !SOLDES_ACTIFS;
    if (!SOLDES_ACTIFS) return;
    $('comptes').innerHTML = COMPTES_SUIVIS.map(c => {
      const info = suivi(c);
      if (!info) {
        return '<li class="compte-ligne"><span class="compte-nom">' + EMOJI_COMPTE[c] + ' ' + c + '</span>' +
          '<span class="compte-infos">Solde pas encore donné</span>' +
          '<button class="bouton bouton-secondaire petit" data-compte="' + c + '" type="button">Ajouter mon solde</button></li>';
      }
      const jours = Math.floor((Date.now() - new Date(info.verifie)) / UN_JOUR);
      return '<li class="compte-ligne"><span class="compte-nom">' + EMOJI_COMPTE[c] + ' ' + c + '</span>' +
        '<strong class="compte-solde">environ ' + ecrireF(soldeEstime(c)) + '</strong>' +
        '<span class="compte-infos">Vérifié ' + (jours === 0 ? "aujourd'hui" : jours === 1 ? 'hier' : 'il y a ' + jours + ' jours') + '</span>' +
        '<button class="bouton bouton-secondaire petit" data-compte="' + c + '" type="button">Vérifier</button></li>';
    }).join('');
  }

  /* ---------- Les dépenses « à compléter » ---------- */

  function afficherACompleter() {
    const n = depenses.filter(aCompleter).length;
    $('a-completer').hidden = n === 0;
    $('a-completer-texte').innerHTML = '❔ <strong>' + n + (n > 1 ? ' lignes' : ' ligne') + ' à compléter</strong>';
  }

  function ouvrirACompleter() {
    const liste = depenses.filter(aCompleter);
    if (!liste.length) { fermerFeuille(); return; }
    ouvrirFeuille('<h3>À compléter</h3><p class="sous">Touche une ligne pour répondre</p><ul class="liste">' +
      liste.map(d => ligneHTML(d)).join('') + '</ul>');
  }

  /* ---------- Écran « Suivi » ---------- */

  function afficherSuivi() {
    const debut = new Date(moisAffiche.getFullYear(), moisAffiche.getMonth(), 1);
    const fin = new Date(moisAffiche.getFullYear(), moisAffiche.getMonth() + 1, 1);
    // Seulement les vraies dépenses : les dépôts et retraits ne sont pas de l'argent dépensé
    const duMois = depenses.filter(d => { const t = new Date(d.date); return estDepense(d) && t >= debut && t < fin; });
    const total = duMois.reduce((s, d) => s + d.montant, 0);

    $('mois-titre').textContent = debut.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
    $('bandeau-libelle').textContent = 'Dépensé en ' + debut.toLocaleDateString('fr-FR', { month: 'long' });
    changerTotal(total);
    const maintenant = new Date();
    $('mois-suivant').disabled = debut.getFullYear() === maintenant.getFullYear() && debut.getMonth() === maintenant.getMonth();

    // Barres par catégorie, de la plus grosse à la plus petite
    const parCat = {};
    duMois.forEach(d => { parCat[d.categorie] = (parCat[d.categorie] || 0) + d.montant; });
    const cats = Object.keys(parCat).sort((a, b) => parCat[b] - parCat[a]);
    const max = cats.length ? parCat[cats[0]] : 1;
    $('vide-mois').hidden = cats.length > 0;
    $('astuce-suivi').innerHTML = cats.length ? astuce('suivi', 'Ici, tu vois <strong>où part ton argent</strong> ce mois-ci. Touche une catégorie pour voir le détail.') : '';
    // Détail par sous-catégorie, affiché quand on touche une famille
    const parSous = {};
    duMois.forEach(d => {
      const cle = d.sousCategorie || 'Sans précision';
      parSous[d.categorie] = parSous[d.categorie] || {};
      parSous[d.categorie][cle] = (parSous[d.categorie][cle] || 0) + d.montant;
    });
    $('barres').innerHTML = cats.map(c => {
      const sous = Object.keys(parSous[c]).sort((a, b) => parSous[c][b] - parSous[c][a]);
      return '<li class="barre"><button class="barre-bouton" type="button" aria-expanded="false">' +
        '<div class="barre-haut"><span>' + STYLE_CATEGORIE[c].emoji + ' ' + echapper(c) +
        '</span><strong>' + ecrireF(parCat[c]) + ' · ' + Math.round(parCat[c] * 100 / total) + ' %</strong></div>' +
        '<div class="barre-fond"><div class="barre-plein" data-largeur="' + (parCat[c] * 100 / max) + '" style="background:' + STYLE_CATEGORIE[c].couleur + '"></div></div></button>' +
        '<ul class="barre-detail" hidden>' + sous.map(sc => '<li><span>' + echapper(sc) + '</span><strong>' + ecrireF(parSous[c][sc]) + '</strong></li>').join('') + '</ul></li>';
    }).join('');
    // Les barres se remplissent avec une petite animation
    requestAnimationFrame(() => requestAnimationFrame(() =>
      document.querySelectorAll('.barre-plein').forEach(b => { b.style.width = b.dataset.largeur + '%'; })));

    // Par moyen de paiement
    const parPai = {};
    duMois.forEach(d => { parPai[d.paiement] = (parPai[d.paiement] || 0) + d.montant; });
    $('paiements').innerHTML = Detection.PAIEMENTS.filter(p => parPai[p]).map(p =>
      '<li class="paiement"><span>' + EMOJI_PAIEMENT[p] + ' ' + p + '</span><strong>' + ecrireF(parPai[p]) + '</strong></li>'
    ).join('') || '<li class="vide">—</li>';

    // Jour par jour
    const parJour = {};
    duMois.forEach(d => {
      const cle = cleJour(new Date(d.date));
      (parJour[cle] = parJour[cle] || []).push(d);
    });
    $('jours').innerHTML = Object.keys(parJour).sort().reverse().map(cle => {
      const l = parJour[cle];
      const jour = new Date(l[0].date).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric' });
      return '<li><button class="jour" data-jour="' + cle + '" type="button"><span><span class="nom-jour">' + jour + '</span><small>' + l.length + (l.length > 1 ? ' dépenses' : ' dépense') + '</small></span><strong>' +
        ecrireF(l.reduce((s, d) => s + d.montant, 0)) + ' ›</strong></button></li>';
    }).join('') || '<li class="vide">—</li>';

    // L'argent reçu du mois, à part : il ne compte pas dans les dépenses
    const recus = depenses.filter(d => { const t = new Date(d.date); return d.type === 'recu' && t >= debut && t < fin; });
    $('carte-recu').hidden = recus.length === 0;
    $('recu-total').textContent = ecrireF(recus.reduce((s, d) => s + d.montant, 0));
    $('recu-nombre').textContent = recus.length + ' fois';

    afficherACompleter();
    afficherComptes();
    afficherDernierEnvoi();
  }

  function cleJour(t) {
    return t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0');
  }

  function ouvrirJour(cle) {
    const liste = depenses.filter(d => d.type !== 'ajustement' && cleJour(new Date(d.date)) === cle);
    if (!liste.length) { fermerFeuille(); return; }
    const titre = new Date(liste[0].date).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
    ouvrirFeuille('<h3 style="text-transform:capitalize">' + titre + '</h3><p class="sous">Total dépensé : ' +
      ecrireF(liste.filter(estDepense).reduce((s, d) => s + d.montant, 0)) + '</p><ul class="liste">' + liste.map(d => ligneHTML(d)).join('') + '</ul>');
  }

  /* ---------- Envoyer une copie à un proche (export CSV) ---------- */

  function fabriquerCSV() {
    // Le point-virgule ; est le séparateur qu'Excel en français comprend directement
    const cellule = (v) => '"' + String(v).replace(/"/g, '""') + '"';
    // Type : Dépense, Dépôt, Retrait, ou Correction du solde (l'écart trouvé lors d'une vérification)
    const lignes = [['Date', 'Heure', 'Type', 'Montant (FCFA)', 'Catégorie', 'Sous-catégorie', 'Paiement ou compte', 'À compléter', 'Texte dicté'].join(';')];
    depenses.slice().reverse().forEach(d => {
      const t = new Date(d.date);
      const depense = estDepense(d);
      lignes.push([cleJour(t), heure(d.date), cellule(depense ? 'Dépense' : NOM_TYPE[d.type]), d.montant,
        cellule(depense ? d.categorie : ''), cellule(depense ? d.sousCategorie || '' : ''),
        cellule(depense ? d.paiement : d.compte || ''), cellule(aCompleter(d) ? 'oui' : ''), cellule(d.texte)].join(';'));
    });
    return '﻿' + lignes.join('\r\n'); // ﻿ = les accents s'affichent bien dans Excel
  }

  // Option B : chaque maman choisit à qui elle envoie sa copie
  function afficherProche() {
    $('libelle-envoyer').textContent = reglages.proche ? 'Envoyer à ' + reglages.proche : 'Envoyer une copie';
    $('changer-proche').hidden = !reglages.proche;
  }

  function demanderProche(suite) {
    ouvrirFeuille('<h3>À qui veux-tu envoyer ta copie&nbsp;?</h3>' +
      '<p class="sous">Une personne de confiance : ton fils, ta fille, une amie… Tu la choisiras dans WhatsApp.</p>' +
      '<input id="champ-proche" class="champ-texte" type="text" placeholder="Son prénom" value="' + echapper(reglages.proche || '') + '">' +
      '<div class="actions"><button id="ok-proche" class="bouton bouton-principal" type="button">Continuer</button></div>');
    setTimeout(() => $('champ-proche').focus(), 250);
    const valider = async () => {
      const prenom = $('champ-proche').value.trim();
      if (!prenom) { $('champ-proche').focus(); return; }
      reglages.proche = prenom.charAt(0).toUpperCase() + prenom.slice(1);
      await sauverReglages();
      afficherProche();
      fermerFeuille();
      if (suite) suite();
    };
    $('ok-proche').addEventListener('click', valider);
    $('champ-proche').addEventListener('keydown', e => { if (e.key === 'Enter') valider(); });
  }

  async function envoyer() {
    if (!depenses.length) { toast('Aucune dépense à envoyer'); return; }
    if (!reglages.proche) { demanderProche(envoyer); return; }
    const nom = 'mes-depenses-' + cleJour(new Date()) + '.csv';
    const fichier = new File([fabriquerCSV()], nom, { type: 'text/csv' });
    try {
      if (navigator.canShare && navigator.canShare({ files: [fichier] })) {
        // Ouvre le menu de partage d'Android (WhatsApp, etc.)
        await navigator.share({ files: [fichier], title: 'Mes dépenses', text: 'Mes dépenses au ' + new Date().toLocaleDateString('fr-FR') });
      } else {
        // Plan B (ordinateur, vieux navigateur) : on télécharge le fichier
        const a = document.createElement('a');
        a.href = URL.createObjectURL(fichier); a.download = nom; a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      }
      await Stockage.ecrireReglage('dernierEnvoi', new Date().toISOString());
      afficherDernierEnvoi();
      $('rappel-copie').hidden = true;
    } catch (e) {
      if (e && e.name !== 'AbortError') toast('L\'envoi n\'a pas marché, réessaie');
    }
  }

  async function afficherDernierEnvoi() {
    const iso = await Stockage.lireReglage('dernierEnvoi', null);
    if (!iso) { $('dernier-envoi').textContent = 'Aucune copie envoyée pour l\'instant.'; return; }
    const jours = Math.floor((Date.now() - new Date(iso)) / 86400000);
    $('dernier-envoi').textContent = 'Dernière copie envoyée ' +
      (jours === 0 ? "aujourd'hui" : jours === 1 ? 'hier' : 'il y a ' + jours + ' jours') + '.';
  }

  /* ---------- Accueil (onboarding) ---------- */

  async function sauverReglages() { await Stockage.ecrireReglage('profil', reglages); }

  function afficherPrenom() {
    $('saisie-titre').textContent = reglages.prenom ? 'Qu\'as-tu payé, ' + reglages.prenom + ' ?' : 'Qu\'as-tu payé ?';
  }

  let etapeAccueil = 1;
  function ouvrirAccueil() {
    arreterEcoute(true);
    etapeAccueil = 1;
    $('champ-prenom').value = reglages.prenom || '';
    montrerEtape(1);
    $('accueil').hidden = false;
  }
  function montrerEtape(n) {
    etapeAccueil = n;
    document.querySelectorAll('.accueil-etape').forEach(e => { e.hidden = Number(e.dataset.etape) !== n; });
    $('accueil').scrollTop = 0;
  }
  async function etapeSuivante() {
    if (etapeAccueil === 1) {
      const prenom = $('champ-prenom').value.trim();
      reglages.prenom = prenom ? prenom.charAt(0).toUpperCase() + prenom.slice(1) : '';
      await sauverReglages();
      afficherPrenom();
      // Pas de dictée possible sur ce téléphone : on saute l'écran du micro
      montrerEtape(Reconnaissance ? 2 : 3);
    } else {
      montrerEtape(etapeAccueil + 1);
    }
  }
  async function terminerAccueil() {
    $('accueil').hidden = true;
    modeEssai = false;
    $('consigne-essai').hidden = true;
    if (!reglages.accueilFait) { reglages.accueilFait = true; await sauverReglages(); }
    if (Reconnaissance) modeVoix();
    window.scrollTo({ top: 0 });
  }

  // L'essai guidé : une dépense « pour de faux », qui n'est pas gardée
  function commencerEssai() {
    $('accueil').hidden = true;
    montrerEcran('jour');
    modeEssai = true;
    $('confirmation').hidden = true;
    $('consigne-essai').hidden = false;
    $('consigne-essai').innerHTML = Reconnaissance
      ? '<strong>Essai :</strong> appuie sur le micro, <strong>garde le doigt</strong> et dis<br>« <strong>pain deux cents en liquide</strong> », puis relâche'
      : '<strong>Essai :</strong> écris « <strong>pain 200 en liquide</strong> » puis touche Enregistrer';
    if (Reconnaissance) { modeVoix(); etatMicro('invite', MSG_REPOS); } else modeTexte('');
  }

  function afficherResultatEssai(texte, r) {
    $('texte').value = '';
    $('consigne-essai').hidden = true;
    const el = $('confirmation');
    const trouve = !!r.montant;
    el.innerHTML =
      '<div class="conf-entete">' +
        '<svg class="coche" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="20"/><path d="M12 20.5l5.5 5.5L28.5 15"/></svg>' +
        '<div><p class="conf-titre">' + (trouve ? 'Bravo !' : 'Presque !') + '</p><p class="conf-sous">J\'ai compris : « ' + echapper(texte) + ' »</p></div>' +
      '</div>' +
      (trouve ?
        '<div class="puces">' +
          '<div class="puce montant"><small>Montant</small><strong>' + ecrireF(r.montant) + '</strong></div>' +
          '<div class="puce"><small>Catégorie</small><strong>' + STYLE_CATEGORIE[r.categorie].emoji + ' ' + echapper(r.categorie) + '</strong>' + (r.sousCategorie ? '<span class="puce-sous">' + echapper(r.sousCategorie) + '</span>' : '') + '</div>' +
          '<div class="puce"><small>Paiement</small><strong>' + EMOJI_PAIEMENT[r.paiement] + ' ' + echapper(r.paiement) + '</strong></div>' +
        '</div>' +
        '<p class="essai-bravo">C\'est exactement comme ça. Pour une vraie dépense, tu verras cette carte : <strong>si quelque chose est faux, touche la case pour corriger.</strong></p>' +
        '<p class="conf-aide">Cet essai n\'est pas gardé dans tes dépenses.</p>' +
        '<div class="actions"><button id="fin-essai" class="bouton bouton-principal" type="button">Commencer pour de vrai</button></div>'
      :
        '<p class="essai-bravo">Je n\'ai pas entendu de montant. Dis bien la somme, par exemple « deux cents ».</p>' +
        '<div class="actions"><button id="refaire-essai" class="bouton bouton-principal" type="button">Réessayer</button>' +
        '<button id="fin-essai" class="lien lien-centre" type="button">Passer l\'essai</button></div>');
    el.hidden = false;
    el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
    setTimeout(() => el.scrollIntoView({ behavior: 'smooth', block: 'center' }), 150);
    clearTimeout(minuterieConfirmation);
    $('fin-essai').addEventListener('click', () => { el.hidden = true; terminerAccueil(); });
    if ($('refaire-essai')) $('refaire-essai').addEventListener('click', () => { el.hidden = true; commencerEssai(); });
  }

  /* ---------- Astuces intégrées (une seule fois chacune) ---------- */
  // L'astuce est DANS l'élément qu'elle explique : elle bouge avec lui et ne peut
  // pas se retrouver au mauvais endroit. « Compris » la fait disparaître pour toujours.

  function astuce(cle, html) {
    if (modeEssai || (reglages.astuces && reglages.astuces[cle])) return '';
    return '<div class="astuce-integree" data-astuce="' + cle + '"><span class="astuce-icone" aria-hidden="true">💡</span>' +
      '<p>' + html + '</p><button class="astuce-ok" type="button">Compris</button></div>';
  }

  async function astuceVue(bouton) {
    const bloc = bouton.closest('.astuce-integree');
    reglages.astuces = reglages.astuces || {};
    reglages.astuces[bloc.dataset.astuce] = true;
    bloc.classList.add('disparait');
    setTimeout(() => bloc.remove(), 250);
    await sauverReglages();
  }

  /* ---------- Rappel de copie : après 7 jours sans copie ---------- */

  async function verifierRappelCopie() {
    if (!depenses.length) return;
    const SEPT_JOURS = 7 * 86400000;
    const dernierEnvoi = await Stockage.lireReglage('dernierEnvoi', null);
    const plusAncienne = depenses[depenses.length - 1].date;
    const reference = dernierEnvoi || plusAncienne;           // depuis la dernière copie, ou la 1re dépense
    const repousse = reglages.rappelRepousse && (Date.now() - new Date(reglages.rappelRepousse) < 86400000);
    if (Date.now() - new Date(reference) < SEPT_JOURS || repousse) return;
    const qui = reglages.proche || 'un proche';
    $('rappel-texte').innerHTML = '💾 <strong>Pense à envoyer ta copie à ' + echapper(qui) + '.</strong> ' +
      (dernierEnvoi ? 'La dernière date de plus d\'une semaine.' : 'Tu n\'en as encore jamais envoyé.');
    $('rappel-copie').hidden = false;
  }

  /* ---------- Navigation et événements ---------- */

  let ecranActif = 'jour';
  function montrerEcran(nom) {
    ecranActif = nom;
    $('ecran-jour').hidden = nom !== 'jour';
    $('ecran-suivi').hidden = nom !== 'suivi';
    document.querySelectorAll('.onglet').forEach(o => o.classList.toggle('actif', o.dataset.ecran === nom));
    if (nom === 'suivi') afficherSuivi(); else afficherJour();
    window.scrollTo({ top: 0 });
    if (nom === 'suivi') afficherProche();
  }
  function rafraichir() { if (ecranActif === 'suivi') afficherSuivi(); else afficherJour(); }

  function toast(message) {
    const t = $('toast');
    t.textContent = message; t.hidden = false;
    t.style.animation = 'none'; void t.offsetWidth; t.style.animation = '';
    clearTimeout(toast.minuterie);
    toast.minuterie = setTimeout(() => { t.hidden = true; }, 2600);
  }

  function trouverDepense(id) { return depenses.find(d => d.id === id); }

  function brancherEvenements() {
    $('formulaire').addEventListener('submit', enregistrer);
    $('voile').addEventListener('click', fermerFeuille);
    document.querySelectorAll('.onglet').forEach(o => o.addEventListener('click', () => montrerEcran(o.dataset.ecran)));
    $('mois-precedent').addEventListener('click', () => { moisAffiche.setMonth(moisAffiche.getMonth() - 1); afficherSuivi(); });
    $('mois-suivant').addEventListener('click', () => { moisAffiche.setMonth(moisAffiche.getMonth() + 1); afficherSuivi(); });
    $('bouton-envoyer').addEventListener('click', envoyer);
    $('changer-proche').addEventListener('click', () => demanderProche());
    $('rappel-envoyer').addEventListener('click', envoyer);
    $('rappel-plus-tard').addEventListener('click', async () => {
      $('rappel-copie').hidden = true;
      reglages.rappelRepousse = new Date().toISOString(); await sauverReglages();
    });
    $('bouton-aide').addEventListener('click', ouvrirAccueil);
    document.addEventListener('click', (e) => { const b = e.target.closest('.astuce-ok'); if (b) astuceVue(b); });
    $('barres').addEventListener('click', (e) => {
      const b = e.target.closest('.barre-bouton'); if (!b) return;
      const detail = b.nextElementSibling, ouvert = b.getAttribute('aria-expanded') === 'true';
      b.setAttribute('aria-expanded', String(!ouvert)); detail.hidden = ouvert;
    });
    document.querySelectorAll('.accueil-suivant').forEach(b => b.addEventListener('click', etapeSuivante));
    $('commencer-essai').addEventListener('click', commencerEssai);
    $('passer-essai').addEventListener('click', terminerAccueil);

    $('confirmation').addEventListener('click', (e) => {
      if (recap && clicRecap(e)) return;
      if (e.target.closest('.conf-fermer')) { $('confirmation').hidden = true; return; }
      const reponse = e.target.closest('.question [data-valeur]');
      if (reponse && derniere) { repondre(derniere, reponse.closest('.question').dataset.question, reponse.dataset.valeur); return; }
      if (e.target.closest('.conf-convertir') && derniere) { enDepense(derniere); return; }
      if (e.target.closest('.conf-annuler') && derniere) { annulerDerniere(); return; }
      const puce = e.target.closest('.puce');
      if (puce && derniere) corrigerChamp(derniere, puce.dataset.champ);
    });
    // Un tap sur une dépense (dans la liste ou dans la feuille d'un jour) l'ouvre
    document.addEventListener('click', (e) => {
      const ligne = e.target.closest('.ligne');
      if (ligne) { const d = trouverDepense(ligne.dataset.id); if (d) ouvrirModification(d); return; }
      const jour = e.target.closest('.jour');
      if (jour) ouvrirJour(jour.dataset.jour);
    });
    // Quand elle recommence à écrire, on range la confirmation précédente
    $('texte').addEventListener('focus', rangerConfirmation);
    $('comptes').addEventListener('click', (e) => { const b = e.target.closest('[data-compte]'); if (b) verifierDepuisSuivi(b.dataset.compte); });
    $('bouton-completer').addEventListener('click', ouvrirACompleter);
    const micro = $('bouton-micro');
    micro.addEventListener('pointerdown', doigtPose);
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(t => micro.addEventListener(t, doigtLeve));
    micro.addEventListener('keydown', toucheClavier);
    micro.addEventListener('contextmenu', e => e.preventDefault());   // pas de menu sur appui long
    $('lien-ecrire').addEventListener('click', () => modeTexte(''));
    $('lien-parler').addEventListener('click', modeVoix);

    // Proposer l'installation sur l'écran d'accueil (Chrome Android)
    let invitation = null;
    window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); invitation = e; $('installer').hidden = false; });
    $('bouton-installer').addEventListener('click', async () => {
      if (!invitation) return;
      invitation.prompt();
      await invitation.userChoice;
      invitation = null; $('installer').hidden = true;
    });
    window.addEventListener('appinstalled', () => { $('installer').hidden = true; Stockage.demanderStockagePermanent(); });

    // Si l'app reste ouverte après minuit, on remet « aujourd'hui » à jour
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) {
        $('date-du-jour').textContent = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
        rafraichir();
      }
    });
  }

  demarrer();
})();
