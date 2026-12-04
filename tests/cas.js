/* Les phrases de test et ce que la détection DOIT trouver.
   [phrase, montant, famille, sous-catégorie, paiement]
   Mettre la sous-catégorie à undefined pour ne pas la vérifier.
   Pour ajouter un test : copier une ligne et la modifier. */
var CAS_DE_TEST = [
  // --- Formats de montant demandés au départ ---
  ['garba 3000',                                3000,  'Nourriture', 'Repas dehors', 'Non précisé'],
  ['garba 3 000',                               3000,  'Nourriture', 'Repas dehors', 'Non précisé'],
  ['garba 3000 F',                              3000,  'Nourriture', 'Repas dehors', 'Non précisé'],
  ['garba trois mille',                         3000,  'Nourriture', 'Repas dehors', 'Non précisé'],
  ['attiéké deux mille cinq cent',              2500,  'Nourriture', 'Repas dehors', 'Non précisé'],
  ['attiéké deux mille cinq cent francs',       2500,  'Nourriture', 'Repas dehors', 'Non précisé'],
  // --- Autres façons d'écrire un montant ---
  ['alloco 500F',                               500,   'Nourriture', 'Repas dehors', 'Non précisé'],
  ['alloco 1.500',                              1500,  'Nourriture', 'Repas dehors', 'Non précisé'],
  ['marché 12 500 FCFA',                        12500, 'Nourriture', 'Marché et courses', 'Non précisé'],
  ['marché 5 mille',                            5000,  'Nourriture', 'Marché et courses', 'Non précisé'],
  ['marché deux mille cinq',                    2500,  'Nourriture', 'Marché et courses', 'Non précisé'],
  ['taxi mille cinq cents',                     1500,  'Transport', 'Taxi et Yango', 'Non précisé'],
  ['loyer quatre-vingt-dix mille',              90000, 'Maison', 'Loyer', 'Non précisé'],
  ['loyer cent cinquante mille',                150000,'Maison', 'Loyer', 'Non précisé'],
  ['deux cent cinquante francs de pain',        250,   'Nourriture', 'Marché et courses', 'Non précisé'],
  ['2 kg de tomates 1500',                      1500,  'Nourriture', 'Marché et courses', 'Non précisé'],
  ['pass internet 1 go 500 F',                  500,   'Téléphone et internet', 'Internet et data', 'Non précisé'],
  // --- Vocabulaire ivoirien ---
  ['gbaka 300 liquide',                         300,   'Transport', 'Gbaka, woro-woro et bus', 'Liquide'],
  ['woro-woro 500',                             500,   'Transport', 'Gbaka, woro-woro et bus', 'Non précisé'],
  ['wôrô-wôrô pour aller au marché 400',        400,   'Transport', 'Gbaka, woro-woro et bus', 'Non précisé'],
  ['Yango 4500 par Wave',                       4500,  'Transport', 'Taxi et Yango', 'Wave'],
  ['facture CIE 25 000 par Wave',               25000, 'Maison', 'Électricité', 'Wave'],
  ['SODECI 12 500 Orange Money',                12500, 'Maison', 'Eau', 'Orange Money'],
  ['facture SODECI 9000',                       9000,  'Maison', 'Eau', 'Non précisé'],
  ['unités 1000 OM',                            1000,  'Téléphone et internet', 'Unités et appels', 'Orange Money'],
  ['crédit MTN deux mille',                     2000,  'Téléphone et internet', 'Unités et appels', 'Non précisé'],
  ['pharmacie quinze mille par carte',          15000, 'Santé', 'Pharmacie', 'Carte'],
  ['bouteille de gaz 6 500',                    6500,  'Maison', 'Gaz', 'Non précisé'],
  // --- Nouvelles familles (retours du premier test) ---
  ['scolarité du petit 50 000 Wave',            50000, 'École', 'Scolarité', 'Wave'],
  ['fournitures scolaires 12 000',              12000, 'École', 'Fournitures', 'Non précisé'],
  ['quête église 2000 en espèces',              2000,  'Offrandes et dons', undefined, 'Liquide'],
  ['offrande 5000',                             5000,  'Offrandes et dons', 'Dîme et quête', 'Non précisé'],
  ['dîme du mois 20 000 Wave',                  20000, 'Offrandes et dons', 'Dîme et quête', 'Wave'],
  ['cotisation funérailles 10 000',             10000, 'Famille', 'Cérémonies', 'Non précisé'],
  ['cotisation de l\'association 3000',         3000,  'Offrandes et dons', 'Cotisations', 'Non précisé'],
  ['le maçon 15 000 pour les travaux',          15000, 'Travaux', 'Main-d\'œuvre', 'Non précisé'],
  ['ciment 5 sacs 30 000',                      30000, 'Travaux', 'Matériaux', 'Non précisé'],
  ['tontine 25 000',                            25000, 'Épargne et tontine', 'Tontine', 'Non précisé'],
  ['épargne 10 000 Orange Money',               10000, 'Épargne et tontine', 'Épargne', 'Orange Money'],
  ['tresses au salon 8000 cash',                8000,  'Perso', 'Beauté et coiffure', 'Liquide'],
  ['pagne 18 000',                              18000, 'Perso', 'Vêtements et pagnes', 'Non précisé'],
  ['cadeau 5000',                               5000,  'Famille', 'Cadeaux', 'Non précisé'],
  // --- Moyens de paiement ---
  ['poisson 3500 en liquide',                   3500,  'Nourriture', 'Marché et courses', 'Liquide'],
  ['poisson 3500 avec Wave',                    3500,  'Nourriture', 'Marché et courses', 'Wave'],
  ['poisson 3500 par orange money',             3500,  'Nourriture', 'Marché et courses', 'Orange Money'],
  ['oranges 1000 au marché',                    1000,  'Nourriture', 'Marché et courses', 'Non précisé'],
  ['courses Carrefour 23 400 carte',            23400, 'Nourriture', 'Marché et courses', 'Carte'],
  ['carte de recharge 1000',                    1000,  'Téléphone et internet', 'Unités et appels', 'Non précisé'],
  ['transfert 5000 à Awa par orange money',     5000,  'Famille', 'Aide et envois', 'Orange Money'],
  ["envoyé à Awa 5000 par OM",                  5000,  'Famille', 'Aide et envois', 'Orange Money'],
  ['frais de transfert 500',                    500,   'Autre', 'Frais de transfert', 'Non précisé'],
  // --- Cas difficiles ---
  ['sachet de bonbons',                         null,  'Nourriture', 'Repas dehors', 'Non précisé'],
  ['quelque chose 700',                         700,   'Autre', null, 'Non précisé']
];
if (typeof module !== 'undefined') module.exports = CAS_DE_TEST;
