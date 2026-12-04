// Lance les tests dans un terminal : node tests/lancer.js
const Detection = require('../detection.js');
const CAS = require('./cas.js');
let ok = 0;
const afficher = (r) => String(r.montant).padStart(6) + ' | ' + (r.categorie + (r.sousCategorie ? ' › ' + r.sousCategorie : '')).padEnd(42) + ' | ' + r.paiement;
for (const [phrase, m, c, sc, p] of CAS) {
  const r = Detection.analyser(phrase, {});
  const bon = r.montant === m && r.categorie === c && (sc === undefined || r.sousCategorie === sc) && r.paiement === p;
  if (bon) ok++;
  console.log((bon ? '✅' : '❌') + ' ' + phrase.padEnd(40) + ' → ' + afficher(r) +
    (bon ? '' : '   (attendu : ' + m + ' | ' + c + (sc ? ' › ' + sc : '') + ' | ' + p + ')'));
}
// Test de l'apprentissage : un mot inconnu, corrigé une fois
const appris = {};
Detection.motsAApprendre('wassa 1000').forEach(w => appris[w] = 'Nourriture › Repas dehors');
const avant = Detection.analyser('wassa 1500', {});
const apres = Detection.analyser('wassa 1500', appris);
const bonAppr = avant.categorie === 'Autre' && apres.categorie === 'Nourriture' && apres.sousCategorie === 'Repas dehors';
console.log((bonAppr ? '✅' : '❌') + ' Apprentissage : « wassa » ' + avant.categorie + ' → corrigé une fois → ' + apres.categorie + ' › ' + apres.sousCategorie);
// Ancien nom de catégorie appris dans la 1re version
const ancien = Detection.analyser('wassa 1500', { wassa: 'Nourriture/marché' }).categorie;
const bonAncien = ancien === 'Nourriture';
console.log((bonAncien ? '✅' : '❌') + ' Ancien nom « Nourriture/marché » appris → ' + ancien);
// Plusieurs dépenses dans une phrase, dépôts et retraits.
// [phrase, ce qu'on attend : une ligne « montant type paiement-ou-compte » par dépense]
const MULTIPLES = [
  ['pain 500, taxi 1000 par Wave, et unités 2000', ['500 depense Non précisé', '1000 depense Wave', '2000 depense Non précisé']],
  ['pain 500 et taxi 1000 tout en liquide',        ['500 depense Liquide', '1000 depense Liquide']],
  ['garba 1000 puis yango 2500 et tout par wave',   ['1000 depense Wave', '2500 depense Wave']],
  ['deux mille et cinq cents de pain',              ['2500 depense Non précisé']],
  ['pain et beurre 500',                            ['500 depense Non précisé']],
  ['2 pains et 3 oeufs 1500',                       ['1500 depense Non précisé']],
  ['retrait de 20000 sur wave et 500 de frais',     ['20000 retrait Wave', '500 depense Wave']],
  ["j'ai déposé 10000 sur mon wave",                ['10000 depot Wave']],
  ['recharger mon OM 5000',                         ['5000 depot Orange Money']],
  ['recharge 1000 unités par wave',                 ['1000 depense Wave']],
  ['dépôt de pain 500',                             ['500 depense Non précisé']],
  ['retrait 50000 à la banque',                     ['50000 retrait Banque ou autre']],
  ['frais de consultation 5000',                    ['5000 depense Non précisé']],
  // Argent reçu : ni une dépense, ni un dépôt
  ["mon fils m'a envoyé 20000 sur wave",            ['20000 recu Wave']],
  ["David m'a envoyé 50000",                        ['50000 recu null']],
  ['tontine reçue 100000 en liquide',               ['100000 recu Liquide']],
  ["j'ai reçu 15000 par orange money",              ['15000 recu Orange Money']],
  ["j'ai envoyé 10000 à ma sœur par wave",          ['10000 depense Wave']],
  ['pain 500 et ma fille m a donné 5000',           ['500 depense Non précisé', '5000 recu null']]
];
let okMulti = 0;
console.log('');
for (const [phrase, attendu] of MULTIPLES) {
  const obtenu = Detection.analyserTout(phrase, {}).map(r => r.montant + ' ' + r.type + ' ' + (r.type === 'depense' ? r.paiement : r.compte));
  const bon = JSON.stringify(obtenu) === JSON.stringify(attendu);
  if (bon) okMulti++;
  console.log((bon ? '✅' : '❌') + ' ' + phrase.padEnd(46) + ' → ' + obtenu.join(' | ') + (bon ? '' : '   (attendu : ' + attendu.join(' | ') + ')'));
}
const total = CAS.length + 2 + MULTIPLES.length, reussis = ok + (bonAppr ? 1 : 0) + (bonAncien ? 1 : 0) + okMulti;
console.log('\n' + reussis + ' / ' + total + ' tests réussis');
process.exit(reussis === total ? 0 : 1);
