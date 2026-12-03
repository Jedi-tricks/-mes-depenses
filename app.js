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

  /* ---------- Petits outils ---------- */

  const $ = (id) => document.getElementById(id);
  const ecrireF = (n) => (n || 0).toLocaleString('fr-FR').replace(/ | /g, ' ') + ' F';
  const echapper = (t) => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const memeJour = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  const heure = (iso) => new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  // « Nourriture › Repas dehors », ou seulement « Nourriture » s'il n'y a pas de sous-catégorie
  const libelleCat = (d) => d.categorie + (d.sousCategorie ? ' › ' + d.sousCategorie : '');
  function pastille(cat) {
    const s = STYLE_CATEGORIE[cat] || STYLE_CATEGORIE.Autre;
    return '<span class="pastille" style="background:' + s.couleur + '22">' + s.emoji + '</span>';
  }

  /* ---------- L'état de l'app (ce qu'elle a en mémoire) ---------- */

  let depenses = [];        // toutes les dépenses, la plus récente d'abord
  let motsAppris = {};      // { "pain": "Nourriture/marché", ... }
  let derniere = null;      // la dépense qu'on vient d'enregistrer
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

  function depensesDuJour() {
    const auj = new Date();
    return depenses.filter(d => memeJour(new Date(d.date), auj));
  }

  function afficherJour(idNouvelle) {
    const liste = depensesDuJour();
    const total = liste.reduce((s, d) => s + d.montant, 0);
    $('bandeau-libelle').textContent = "Dépensé aujourd'hui";
    changerTotal(total);
    $('compte-jour').textContent = liste.length ? liste.length + (liste.length > 1 ? ' dépenses' : ' dépense') : '';
    $('vide-jour').hidden = liste.length > 0;
    $('liste-jour').innerHTML = liste.map(d => ligneHTML(d, d.id === idNouvelle)).join('');
  }

  function ligneHTML(d, nouvelle) {
    return '<li><button class="ligne' + (nouvelle ? ' nouvelle' : '') + '" data-id="' + d.id + '" type="button">' +
      pastille(d.categorie) +
      '<span class="ligne-milieu"><p class="ligne-texte">' + echapper(d.texte || d.categorie) + '</p>' +
      '<p class="ligne-infos">' + heure(d.date) + ' · ' + echapper(d.sousCategorie || d.categorie) + ' · ' + echapper(d.paiement) + '</p></span>' +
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
    const resultat = Detection.analyser(texte, motsAppris);
    if (modeEssai) { afficherResultatEssai(texte, resultat); return; }
    if (!resultat.montant) {
      // Pas de montant trouvé : on le demande avant d'enregistrer
      demanderMontant(texte, async (montant) => { resultat.montant = montant; await sauver(texte, resultat); });
      return;
    }
    await sauver(texte, resultat);
  }

  async function sauver(texte, resultat) {
    const fiche = await Stockage.ajouter({
      texte: texte, montant: resultat.montant, categorie: resultat.categorie,
      sousCategorie: resultat.sousCategorie, paiement: resultat.paiement
    });
    depenses.unshift(fiche);
    $('texte').value = '';
    $('texte').blur();
    if (navigator.vibrate) navigator.vibrate(30);
    derniere = fiche;
    afficherJour(fiche.id);
    afficherConfirmation(fiche);
  }

  // Le bouton « Annuler » de la confirmation : on retire la dépense qu'on vient d'ajouter
  async function annulerDerniere() {
    const id = derniere.id;
    await Stockage.supprimer(id);
    depenses = depenses.filter(x => x.id !== id);
    derniere = null;
    $('confirmation').hidden = true;
    afficherJour();
    toast('Dépense annulée');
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
    $('confirmation').hidden = true;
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

  function afficherConfirmation(d) {
    const el = $('confirmation');
    el.innerHTML =
      '<div class="conf-entete">' +
        '<svg class="coche" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="20"/><path d="M12 20.5l5.5 5.5L28.5 15"/></svg>' +
        '<div><p class="conf-titre">Enregistré</p><p class="conf-sous">C\'est gardé sur ton téléphone</p></div>' +
        '<button class="conf-fermer" type="button" aria-label="Fermer">×</button>' +
      '</div>' +
      '<div class="puces">' +
        '<button class="puce montant" data-champ="montant" type="button"><small>Montant <span class="crayon">✎ modifier</span></small><strong>' + ecrireF(d.montant) + '</strong></button>' +
        '<button class="puce" data-champ="categorie" type="button"><small>Catégorie</small><strong>' + STYLE_CATEGORIE[d.categorie].emoji + ' ' + echapper(d.categorie) + '</strong>' + (d.sousCategorie ? '<span class="puce-sous">' + echapper(d.sousCategorie) + '</span>' : '') + '</button>' +
        '<button class="puce" data-champ="paiement" type="button"><small>Paiement</small><strong>' + EMOJI_PAIEMENT[d.paiement] + ' ' + echapper(d.paiement) + '</strong></button>' +
      '</div>' +
      (astuce('corriger', 'Si quelque chose est faux, <strong>touche la case</strong> pour corriger. Je retiendrai pour la prochaine fois.')
        || '<p class="conf-aide">Une erreur ? Touche la case à corriger.</p>') +
      '<button class="conf-annuler" type="button">Annuler cette dépense</button>';
    el.hidden = false;
    // On relance l'animation à chaque nouvelle dépense
    el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
    // On fait défiler l'écran pour qu'elle voie bien la confirmation
    setTimeout(() => el.scrollIntoView({ behavior: 'smooth', block: 'center' }), 150);
    relancerMinuterie();
  }

  function relancerMinuterie() {
    clearTimeout(minuterieConfirmation);
    minuterieConfirmation = setTimeout(() => { $('confirmation').hidden = true; }, 20000);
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

  function boutonsChoix(liste, actuel, avecPastille) {
    return '<div class="choix">' + liste.map(v =>
      '<button type="button" data-valeur="' + echapper(v) + '" class="' + (v === actuel ? 'choisi' : '') + '">' +
      (avecPastille ? pastille(v) : '<span aria-hidden="true">' + EMOJI_PAIEMENT[v] + '</span>') + echapper(v) + '</button>'
    ).join('') + '</div>';
  }

  // Changer un seul champ (depuis la carte de confirmation)
  function corrigerChamp(d, champ) {
    if (champ === 'montant') {
      demanderMontant(d.texte, async (m) => { d.montant = m; await miseAJour(d); }, d.montant);
      return;
    }
    if (champ === 'categorie') { choisirCategorie(d); return; }
    ouvrirFeuille('<h3>Payé comment ?</h3>' +
      '<p class="sous">« ' + echapper(d.texte) + ' »</p>' + boutonsChoix(Detection.PAIEMENTS, d.paiement, false));
    $('feuille').querySelectorAll('.choix button').forEach(b => b.addEventListener('click', async () => {
      d.paiement = b.dataset.valeur;
      fermerFeuille();
      await miseAJour(d);
    }));
  }

  // Corriger la catégorie en deux temps : 1) la grande famille (déjà enregistrée
  // dès ce tap), 2) si elle veut, la sous-catégorie. Elle peut s'arrêter à l'étape 1.
  function choisirCategorie(d) {
    ouvrirFeuille('<h3>Quelle catégorie ?</h3>' +
      '<p class="sous">« ' + echapper(d.texte) + ' »</p>' + boutonsChoix(Detection.CATEGORIES, d.categorie, true));
    $('feuille').querySelectorAll('.choix button').forEach(b => b.addEventListener('click', async () => {
      const famille = b.dataset.valeur;
      if (famille !== d.categorie) {
        d.categorie = famille; d.sousCategorie = null;
        await apprendre(d.texte, famille);
        await miseAJour(d);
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
        await miseAJour(d);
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
    let categorie = d.categorie, sousCategorie = d.sousCategorie || null, paiement = d.paiement;
    const boutonsSous = (fam) => (Detection.SOUS_CATEGORIES[fam] || []).map(sc =>
      '<button type="button" data-valeur="' + echapper(sc) + '" class="' + (sc === sousCategorie ? 'choisi' : '') + '">' + echapper(sc) + '</button>').join('');
    ouvrirFeuille(
      '<h3>Modifier la dépense</h3>' +
      '<p class="sous">' + new Date(d.date).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }) + ' à ' + heure(d.date) + '</p>' +
      '<label for="m-montant">Montant (F)</label>' +
      '<input id="m-montant" class="champ-montant" inputmode="numeric" pattern="[0-9]*" value="' + d.montant + '">' +
      '<label>Catégorie</label><div id="m-cat">' + boutonsChoix(Detection.CATEGORIES, categorie, true) + '</div>' +
      '<div id="m-sous" class="choix-sous">' + boutonsSous(categorie) + '</div>' +
      '<label>Paiement</label><div id="m-pai">' + boutonsChoix(Detection.PAIEMENTS, paiement, false) + '</div>' +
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
      categorie = v;
      $('m-sous').innerHTML = boutonsSous(v);
      brancherSous();
    });
    brancherSous();
    choisir('m-pai', v => paiement = v);
    $('m-ok').addEventListener('click', async () => {
      const m = parseInt($('m-montant').value.replace(/\D/g, ''), 10);
      if (!m) { $('m-montant').focus(); return; }
      const texte = $('m-texte').value.trim() || d.texte;
      if (categorie !== d.categorie || sousCategorie !== (d.sousCategorie || null))
        await apprendre(texte, categorie + (sousCategorie ? ' › ' + sousCategorie : ''));
      Object.assign(d, { montant: m, categorie: categorie, sousCategorie: sousCategorie, paiement: paiement, texte: texte });
      fermerFeuille();
      await miseAJour(d);
      toast('Modification enregistrée');
    });
    // Supprimer demande une 2e confirmation, pour éviter les erreurs
    $('m-suppr').addEventListener('click', async (e) => {
      const b = e.currentTarget;
      if (!b.classList.contains('confirmer')) { b.classList.add('confirmer'); b.textContent = 'Oui, supprimer'; return; }
      await Stockage.supprimer(d.id);
      depenses = depenses.filter(x => x.id !== d.id);
      if (derniere && derniere.id === d.id) { derniere = null; $('confirmation').hidden = true; }
      fermerFeuille();
      rafraichir();
      toast('Dépense supprimée');
    });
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

  /* ---------- Écran « Suivi » ---------- */

  function afficherSuivi() {
    const debut = new Date(moisAffiche.getFullYear(), moisAffiche.getMonth(), 1);
    const fin = new Date(moisAffiche.getFullYear(), moisAffiche.getMonth() + 1, 1);
    const duMois = depenses.filter(d => { const t = new Date(d.date); return t >= debut && t < fin; });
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

    afficherDernierEnvoi();
  }

  function cleJour(t) {
    return t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0');
  }

  function ouvrirJour(cle) {
    const liste = depenses.filter(d => cleJour(new Date(d.date)) === cle);
    if (!liste.length) { fermerFeuille(); return; }
    const titre = new Date(liste[0].date).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
    ouvrirFeuille('<h3 style="text-transform:capitalize">' + titre + '</h3><p class="sous">Total : ' +
      ecrireF(liste.reduce((s, d) => s + d.montant, 0)) + '</p><ul class="liste">' + liste.map(d => ligneHTML(d)).join('') + '</ul>');
  }

  /* ---------- Envoyer une copie à un proche (export CSV) ---------- */

  function fabriquerCSV() {
    // Le point-virgule ; est le séparateur qu'Excel en français comprend directement
    const cellule = (v) => '"' + String(v).replace(/"/g, '""') + '"';
    const lignes = [['Date', 'Heure', 'Montant (FCFA)', 'Catégorie', 'Sous-catégorie', 'Paiement', 'Texte dicté'].join(';')];
    depenses.slice().reverse().forEach(d => {
      const t = new Date(d.date);
      lignes.push([cleJour(t), heure(d.date), d.montant, cellule(d.categorie), cellule(d.sousCategorie || ''), cellule(d.paiement), cellule(d.texte)].join(';'));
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
      if (e.target.closest('.conf-fermer')) { $('confirmation').hidden = true; return; }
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
    $('texte').addEventListener('focus', () => { $('confirmation').hidden = true; });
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
