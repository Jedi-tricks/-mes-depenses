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
const total = CAS.length + 2, reussis = ok + (bonAppr ? 1 : 0) + (bonAncien ? 1 : 0);
console.log('\n' + reussis + ' / ' + total + ' tests réussis');
process.exit(reussis === total ? 0 : 1);
