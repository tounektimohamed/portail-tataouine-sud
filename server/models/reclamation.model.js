/**
 * Modèle de données pour les réclamations et signalements citoyens
 * Utilise des requêtes préparées SQLite strictement paramétrées
 * Commune de Tataouine Sud
 */

const crypto = require('node:crypto');
const { getDatabase } = require('./db');
const { generateTrackingReference } = require('../services/reference.service');

const ReclamationModel = {
  /**
   * Enregistre un nouveau signalement en base
   */
  create(data) {
    const db = getDatabase();
    const id = crypto.randomUUID();
    const reference = generateTrackingReference(db);
    const now = new Date().toISOString();

    const stmt = db.prepare(`
      INSERT INTO reclamations (
        id,
        form_type,
        reference,
        type_demande,
        quartier,
        adresse_incident,
        description,
        nom_citoyen,
        contact_citoyen,
        rgpd_consent,
        status,
        created_at,
        updated_at,
        is_archived
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)
    `);

    stmt.run(
      id,
      data.form_type || 'reclamation',
      reference,
      data.typeDemande,
      data.quartier,
      data.adresseIncident || null,
      data.description,
      data.nomCitoyen || null,
      data.contactCitoyen || null,
      data.rgpdConsent ? 1 : 0,
      'nouveau',
      now,
      now
    );

    return {
      id,
      reference,
      status: 'nouveau',
      createdAt: now
    };
  },

  /**
   * Recherche par référence publique
   */
  findByReference(reference) {
    const db = getDatabase();
    const stmt = db.prepare('SELECT * FROM reclamations WHERE reference = ?');
    return stmt.get(reference);
  },

  /**
   * Recherche par identifiant interne
   */
  findById(id) {
    const db = getDatabase();
    const stmt = db.prepare('SELECT * FROM reclamations WHERE id = ?');
    return stmt.get(id);
  },

  /**
   * Liste les enregistrements avec filtres optionnels
   */
  list({ status, category, isArchived = 0, limit = 50, offset = 0 } = {}) {
    const db = getDatabase();
    let query = 'SELECT * FROM reclamations WHERE is_archived = ?';
    const params = [isArchived ? 1 : 0];

    if (status) {
      query += ' AND status = ?';
      params.push(status);
    }

    if (category) {
      query += ' AND type_demande = ?';
      params.push(category);
    }

    query += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
    params.push(limit, offset);

    const stmt = db.prepare(query);
    return stmt.all(...params);
  },

  /**
   * Met à jour le statut administratif d'un signalement
   */
  updateStatus(idOrRef, newStatus) {
    const db = getDatabase();
    const now = new Date().toISOString();
    const stmt = db.prepare(`
      UPDATE reclamations 
      SET status = ?, updated_at = ? 
      WHERE (id = ? OR reference = ?)
    `);
    stmt.run(newStatus, now, idOrRef, idOrRef);
    return this.findByReference(idOrRef) || this.findById(idOrRef);
  },

  /**
   * Archivage logique
   */
  archive(idOrRef) {
    const db = getDatabase();
    const now = new Date().toISOString();
    const stmt = db.prepare(`
      UPDATE reclamations 
      SET is_archived = 1, archived_at = ?, updated_at = ? 
      WHERE (id = ? OR reference = ?)
    `);
    stmt.run(now, now, idOrRef, idOrRef);
    return this.findByReference(idOrRef) || this.findById(idOrRef);
  },

  /**
   * Purge explicite des enregistrements de test fictifs
   */
  purgeTestRecords() {
    const db = getDatabase();
    const stmt = db.prepare(`
      DELETE FROM reclamations 
      WHERE nom_citoyen LIKE '%TEST%' 
         OR contact_citoyen LIKE '%test@example.com%' 
         OR description LIKE '%DONNÉE FICTIVE%' 
         OR description LIKE '%TEST ATELIER%'
    `);
    const result = stmt.run();
    return result;
  },

  /**
   * Statistiques récapitulatives pour l'administration
   */
  getStats() {
    const db = getDatabase();
    const total = db.prepare('SELECT COUNT(*) as count FROM reclamations').get().count;
    const active = db.prepare('SELECT COUNT(*) as count FROM reclamations WHERE is_archived = 0').get().count;
    const archived = db.prepare('SELECT COUNT(*) as count FROM reclamations WHERE is_archived = 1').get().count;
    const byStatus = db.prepare('SELECT status, COUNT(*) as count FROM reclamations GROUP BY status').all();
    const byCategory = db.prepare('SELECT type_demande, COUNT(*) as count FROM reclamations GROUP BY type_demande').all();

    return { total, active, archived, byStatus, byCategory };
  }
};

module.exports = ReclamationModel;
