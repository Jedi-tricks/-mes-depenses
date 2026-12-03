/* Les phrases de test et ce que la détection DOIT trouver.
   [phrase, montant attendu, catégorie attendue, paiement attendu]
   Pour ajouter un test : copier une ligne et la modifier. */
var CAS_DE_TEST = [
  // --- Formats de montant demandés par David ---
  ['garba 3000',                                3000,  'Nourriture/marché', 'Non précisé'],
  ['garba 3 000',                               3000,  'Nourriture/marché', 'Non précisé'],
  ['garba 3000 F',                              3000,  'Nourriture/marché', 'Non précisé'],
  ['garba trois mille',                         3000,  'Nourriture/marché', 'Non précisé'],
  ['attiéké deux mille cinq cent',              2500,  'Nourriture/marché', 'Non précisé'],
  ['attiéké deux mille cinq cent francs',       2500,  'Nourriture/marché', 'Non précisé'],
  // --- Autres façons d'écrire un montant ---
  ['alloco 500F',                               500,   'Nourriture/marché', 'Non précisé'],
  ['alloco 1.500',                              1500,  'Nourriture/marché', 'Non précisé'],
  ['marché 12 500 FCFA',                        12500, 'Nourriture/marché', 'Non précisé'],
  ['marché 5 mille',                            5000,  'Nourriture/marché', 'Non précisé'],
  ['marché deux mille cinq',                    2500,  'Nourriture/marché', 'Non précisé'],
  ['taxi mille cinq cents',                     1500,  'Transport',         'Non précisé'],
  ['loyer quatre-vingt-dix mille',              90000, 'Maison',            'Non précisé'],
  ['loyer cent cinquante mille',                150000,'Maison',            'Non précisé'],
  ['deux cent cinquante francs de pain',        250,   'Nourriture/marché', 'Non précisé'],
  ['2 kg de tomates 1500',                      1500,  'Nourriture/marché', 'Non précisé'],
  ['pass internet 1 go 500 F',                  500,   'Crédit et data',    'Non précisé'],
  // --- Vocabulaire ivoirien ---
  ['gbaka 300 liquide',                         300,   'Transport',         'Liquide'],
  ['woro-woro 500',                             500,   'Transport',         'Non précisé'],
  ['wôrô-wôrô pour aller au marché 400',        400,   'Transport',         'Non précisé'],
  ['Yango 4500 par Wave',                       4500,  'Transport',         'Wave'],
  ['facture CIE 25 000 par Wave',               25000, 'Maison',            'Wave'],
  ['SODECI 12 500 Orange Money',                12500, 'Maison',            'Orange Money'],
  ['unités 1000 OM',                            1000,  'Crédit et data',    'Orange Money'],
  ['crédit MTN deux mille',                     2000,  'Crédit et data',    'Non précisé'],
  ['pharmacie quinze mille par carte',          15000, 'Santé',             'Carte'],
  ['scolarité du petit 50 000 Wave',            50000, 'Famille',           'Wave'],
  ['cotisation funérailles 10 000',             10000, 'Famille',           'Non précisé'],
  ['tresses au salon 8000 cash',                8000,  'Perso',             'Liquide'],
  ['quête église 2000 en espèces',              2000,  'Perso',             'Liquide'],
  ['bouteille de gaz 6 500',                    6500,  'Maison',            'Non précisé'],
  // --- Moyens de paiement ---
  ['poisson 3500 en liquide',                   3500,  'Nourriture/marché', 'Liquide'],
  ['poisson 3500 avec Wave',                    3500,  'Nourriture/marché', 'Wave'],
  ['poisson 3500 par orange money',             3500,  'Nourriture/marché', 'Orange Money'],
  ['oranges 1000 au marché',                    1000,  'Nourriture/marché', 'Non précisé'],
  ['courses Carrefour 23 400 carte',            23400, 'Nourriture/marché', 'Carte'],
  ['carte de recharge 1000',                    1000,  'Crédit et data',    'Non précisé'],
  // --- Cas difficiles ---
  ['cadeau 5000',                               5000,  'Famille',           'Non précisé'],
  ['sachet de bonbons',                         null,  'Nourriture/marché', 'Non précisé'],
  ['quelque chose 700',                         700,   'Autre',             'Non précisé']
];
if (typeof module !== 'undefined') module.exports = CAS_DE_TEST;
