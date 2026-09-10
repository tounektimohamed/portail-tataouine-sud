/**
 * Service de génération de référence officielle
 * Format : TAT-2026-REC-XXXX
 * Commune de Tataouine Sud
 */

const crypto = require('node:crypto');

function generateTrackingReference(db) {
  const currentYear = new Date().getFullYear();
  let reference = '';
  let isUnique = false;
  let attempts = 0;

  while (!isUnique && attempts < 10) {
    attempts++;
    // Nombre aléatoire sécurisé entre 1000 et 9999
    const randomNum = crypto.randomInt(1000, 10000);
    reference = `TAT-${currentYear}-REC-${randomNum}`;

    if (!db) {
      return reference;
    }

    // Vérifier l'unicité dans la table reclamations
    const stmt = db.prepare('SELECT id FROM reclamations WHERE reference = ?');
    const existing = stmt.get(reference);
    if (!existing) {
      isUnique = true;
    }
  }

  return reference;
}

module.exports = { generateTrackingReference };
