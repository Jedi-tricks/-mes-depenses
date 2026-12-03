// Lance les tests dans un terminal : node tests/lancer.js
const Detection = require('../detection.js');
const CAS = require('./cas.js');
let ok = 0;
for (const [phrase, m, c, p] of CAS) {
  const r = Detection.analyser(phrase, {});
  const bon = r.montant === m && r.categorie === c && r.paiement === p;
  if (bon) ok++;
  console.log((bon ? '✅' : '❌') + ' ' + phrase.padEnd(42) + ' → ' + String(r.montant).padStart(6) + ' | ' + r.categorie.padEnd(18) + ' | ' + r.paiement +
    (bon ? '' : '   (attendu : ' + m + ' | ' + c + ' | ' + p + ')'));
}
// Test de l'apprentissage
const appris = {};
Detection.motsAApprendre('brochettes 1000').forEach(w => appris[w] = 'Nourriture/marché');
const avant = Detection.analyser('brochettes 1500', {}).categorie;
const apres = Detection.analyser('brochettes 1500', appris).categorie;
const bonAppr = avant === 'Autre' && apres === 'Nourriture/marché';
console.log((bonAppr ? '✅' : '❌') + ' Apprentissage : « brochettes » ' + avant + ' → corrigé une fois → ' + apres);
console.log('\n' + (ok + (bonAppr ? 1 : 0)) + ' / ' + (CAS.length + 1) + ' tests réussis');
process.exit(ok === CAS.length && bonAppr ? 0 : 1);
