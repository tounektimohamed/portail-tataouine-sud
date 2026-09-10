/**
 * Modèle de données d'Administration et Sécurité
 * Commune de Tataouine Sud
 * Requêtes SQLite préparées et paramétrées
 */

const crypto = require('node:crypto');
const { getDatabase } = require('./db');
const AuthService = require('../services/auth.service');

const AdminModel = {
  // ===================================================================
  // 1. GESTION DES UTILISATEURS ADMINISTRATIFS
  // ===================================================================

  createAdminUser({ username, password, fullName, role = 'agent_municipal' }) {
    const db = getDatabase();
    const id = crypto.randomUUID();
    const { salt, hash } = AuthService.hashPassword(password);
    const now = new Date().toISOString();

    const stmt = db.prepare(`
      INSERT INTO admin_users (
        id, username, password_hash, salt, full_name, role, is_active, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)
    `);

    stmt.run(id, username.trim().toLowerCase(), hash, salt, fullName.trim(), role, now, now);

    return { id, username: username.trim().toLowerCase(), fullName: fullName.trim(), role };
  },

  findAdminByUsername(username) {
    if (!username) return null;
    const db = getDatabase();
    const stmt = db.prepare('SELECT * FROM admin_users WHERE username = ?');
    return stmt.get(username.trim().toLowerCase());
  },

  findAdminById(id) {
    if (!id) return null;
    const db = getDatabase();
    const stmt = db.prepare('SELECT id, username, full_name, role, is_active, last_login, created_at FROM admin_users WHERE id = ?');
    return stmt.get(id);
  },

  updateLastLogin(userId) {
    const db = getDatabase();
    const now = new Date().toISOString();
    const stmt = db.prepare('UPDATE admin_users SET last_login = ?, updated_at = ? WHERE id = ?');
    stmt.run(now, now, userId);
  },

  countAdmins() {
    const db = getDatabase();
    return db.prepare('SELECT COUNT(*) as count FROM admin_users').get().count;
  },

  // ===================================================================
  // 2. GESTION DES SESSIONS SÉCURISÉES
  // ===================================================================

  createSession({ userId, token, expiresAt, ipAddress, userAgent }) {
    const db = getDatabase();
    const now = new Date().toISOString();

    const stmt = db.prepare(`
      INSERT INTO admin_sessions (session_token, user_id, expires_at, created_at, ip_address, user_agent)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    stmt.run(token, userId, expiresAt, now, ipAddress || null, userAgent || null);
  },

  findValidSession(token) {
    if (!token) return null;
    const db = getDatabase();
    const now = new Date().toISOString();

    const stmt = db.prepare(`
      SELECT 
        s.session_token,
        s.expires_at,
        u.id as user_id,
        u.username,
        u.full_name,
        u.role,
        u.is_active
      FROM admin_sessions s
      JOIN admin_users u ON s.user_id = u.id
      WHERE s.session_token = ? AND s.expires_at > ? AND u.is_active = 1
    `);

    return stmt.get(token, now);
  },

  deleteSession(token) {
    if (!token) return;
    const db = getDatabase();
    const stmt = db.prepare('DELETE FROM admin_sessions WHERE session_token = ?');
    stmt.run(token);
  },

  cleanExpiredSessions() {
    const db = getDatabase();
    const now = new Date().toISOString();
    const stmt = db.prepare('DELETE FROM admin_sessions WHERE expires_at <= ?');
    stmt.run(now);
  },

  // ===================================================================
  // 3. JOURNALISATION D'AUDIT
  // ===================================================================

  logAction({ userId = null, username = null, action, targetType = null, targetId = null, details = null, ipAddress = null }) {
    try {
      const db = getDatabase();
      const id = crypto.randomUUID();
      const now = new Date().toISOString();

      const stmt = db.prepare(`
        INSERT INTO admin_audit_logs (
          id, user_id, username, action, target_type, target_id, details, ip_address, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      stmt.run(
        id,
        userId,
        username,
        action,
        targetType,
        targetId,
        typeof details === 'object' ? JSON.stringify(details) : details,
        ipAddress,
        now
      );
    } catch (e) {
      console.error('[AUDIT] Erreur lors de l\'enregistrement du journal d\'audit :', e.message);
    }
  },

  getAuditLogs({ limit = 50, offset = 0, action = null } = {}) {
    const db = getDatabase();
    let query = 'SELECT * FROM admin_audit_logs';
    const params = [];

    if (action) {
      query += ' WHERE action = ?';
      params.push(action);
    }

    query += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
    params.push(limit, offset);

    const stmt = db.prepare(query);
    return stmt.all(...params);
  },

  // ===================================================================
  // 4. CONSULTATION & GESTION DES SIGNALEMENTS PAR LES AGENTS
  // ===================================================================

  /**
   * Liste administrative avec filtres multiples et masquage des données sensibles en vue liste
   */
  listReclamationsForAdmin({ status, category, quartier, dateFrom, dateTo, limit = 50, offset = 0 } = {}) {
    const db = getDatabase();
    let query = 'SELECT id, form_type, reference, type_demande, quartier, adresse_incident, status, created_at, updated_at, is_archived, nom_citoyen FROM reclamations WHERE is_archived = 0';
    const params = [];

    if (status) {
      query += ' AND status = ?';
      params.push(status);
    }

    if (category) {
      query += ' AND type_demande = ?';
      params.push(category);
    }

    if (quartier) {
      query += ' AND quartier = ?';
      params.push(quartier);
    }

    if (dateFrom) {
      query += ' AND created_at >= ?';
      params.push(dateFrom);
    }

    if (dateTo) {
      query += ' AND created_at <= ?';
      params.push(dateTo);
    }

    query += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
    params.push(limit, offset);

    const stmt = db.prepare(query);
    const rows = stmt.all(...params);

    // Masquage protecteur des données personnelles en vue de liste
    return rows.map(r => ({
      id: r.id,
      formType: r.form_type,
      reference: r.reference,
      typeDemande: r.type_demande,
      quartier: r.quartier,
      adresseIncident: r.adresse_incident,
      status: r.status,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
      nomCitoyenMasque: r.nom_citoyen ? (r.nom_citoyen.slice(0, 1) + '***') : '(Non communiqué)'
    }));
  },

  /**
   * Détail intégral d'un signalement (réservé à l'instruction par un agent connecté)
   */
  getReclamationDetail(idOrRef) {
    const db = getDatabase();
    const stmt = db.prepare(`
      SELECT * FROM reclamations 
      WHERE (id = ? OR reference = ?) AND is_archived = 0
    `);
    return stmt.get(idOrRef, idOrRef);
  },

  /**
   * Mise à jour du statut par un agent habilité
   */
  updateReclamationStatus(idOrRef, newStatus) {
    const validStatuses = ['nouveau', 'recue', 'en_cours', 'traitee', 'classee', 'rejetee'];
    if (!validStatuses.includes(newStatus)) {
      throw new Error(`Statut invalide : ${newStatus}`);
    }

    const db = getDatabase();
    const now = new Date().toISOString();

    const stmt = db.prepare(`
      UPDATE reclamations 
      SET status = ?, updated_at = ? 
      WHERE (id = ? OR reference = ?) AND is_archived = 0
    `);

    stmt.run(newStatus, now, idOrRef, idOrRef);
    return this.getReclamationDetail(idOrRef);
  },

  /**
   * Export des données autorisées (excluant les données de contact non nécessaires)
   */
  exportAuthorizedData({ status, category, quartier } = {}) {
    const db = getDatabase();
    let query = `
      SELECT 
        reference,
        created_at,
        type_demande,
        quartier,
        adresse_incident,
        status,
        description
      FROM reclamations 
      WHERE is_archived = 0
    `;
    const params = [];

    if (status) {
      query += ' AND status = ?';
      params.push(status);
    }
    if (category) {
      query += ' AND type_demande = ?';
      params.push(category);
    }
    if (quartier) {
      query += ' AND quartier = ?';
      params.push(quartier);
    }

    query += ' ORDER BY created_at DESC';

    const stmt = db.prepare(query);
    return stmt.all(...params);
  }
};

module.exports = AdminModel;
