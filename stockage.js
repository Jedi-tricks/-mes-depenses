/* =====================================================================
   stockage.js — enregistrer les dépenses SUR LE TÉLÉPHONE
   ---------------------------------------------------------------------
   On utilise IndexedDB : une petite base de données intégrée au navigateur
   (Chrome sur Android). Elle survit à la fermeture de l'app et au
   redémarrage du téléphone, et elle marche sans internet.

   La base s'appelle « mes-depenses » et contient deux « tiroirs » :
     - depenses : une fiche par dépense
         { id, date (ISO), texte, montant, categorie, paiement }
     - reglages : des petites infos (mots appris, date du dernier envoi…)
   ===================================================================== */
(function (global) {
  'use strict';

  const NOM_BASE = 'mes-depenses';
  const VERSION = 1;
  let basePromise = null;

  // Ouvre la base (et la crée la toute première fois)
  function ouvrir() {
    if (basePromise) return basePromise;
    basePromise = new Promise(function (resolve, reject) {
      const req = indexedDB.open(NOM_BASE, VERSION);
      req.onupgradeneeded = function () {
        const db = req.result;
        if (!db.objectStoreNames.contains('depenses')) {
          const t = db.createObjectStore('depenses', { keyPath: 'id' });
          t.createIndex('date', 'date');
        }
        if (!db.objectStoreNames.contains('reglages')) db.createObjectStore('reglages');
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error); };
    });
    return basePromise;
  }

  // Petit utilitaire : exécute une opération dans un tiroir et attend la fin
  function operation(tiroir, mode, action) {
    return ouvrir().then(function (db) {
      return new Promise(function (resolve, reject) {
        const tx = db.transaction(tiroir, mode);
        const req = action(tx.objectStore(tiroir));
        tx.oncomplete = function () { resolve(req ? req.result : undefined); };
        tx.onerror = function () { reject(tx.error); };
        tx.onabort = function () { reject(tx.error); };
      });
    });
  }

  // Demande à Android de ne JAMAIS effacer nos données pour faire de la place.
  // Chrome accepte en général quand l'app est installée sur l'écran d'accueil.
  function demanderStockagePermanent() {
    if (navigator.storage && navigator.storage.persist) {
      return navigator.storage.persisted().then(function (deja) {
        return deja ? true : navigator.storage.persist();
      }).catch(function () { return false; });
    }
    return Promise.resolve(false);
  }

  function nouvelId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  const Stockage = {
    demanderStockagePermanent: demanderStockagePermanent,

    ajouter: function (depense) {
      const fiche = Object.assign({ id: nouvelId(), date: new Date().toISOString() }, depense);
      return operation('depenses', 'readwrite', s => s.put(fiche)).then(() => fiche);
    },
    modifier: function (fiche) {
      return operation('depenses', 'readwrite', s => s.put(fiche)).then(() => fiche);
    },
    supprimer: function (id) {
      return operation('depenses', 'readwrite', s => s.delete(id));
    },
    toutes: function () {
      return operation('depenses', 'readonly', s => s.getAll()).then(function (liste) {
        return liste.sort((a, b) => a.date < b.date ? 1 : -1); // la plus récente d'abord
      });
    },

    lireReglage: function (cle, parDefaut) {
      return operation('reglages', 'readonly', s => s.get(cle))
        .then(v => v === undefined ? parDefaut : v);
    },
    ecrireReglage: function (cle, valeur) {
      return operation('reglages', 'readwrite', s => s.put(valeur, cle));
    }
  };

  global.Stockage = Stockage;
})(window);
