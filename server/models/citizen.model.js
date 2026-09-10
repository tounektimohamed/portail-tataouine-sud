/**
 * Modèle de données citoyen - Espace personnel
 * Commune de Tataouine Sud
 * Requêtes SQLite préparées et strictement paramétrées
 */

const crypto = require('node:crypto');
const { getDatabase } = require('./db');
const AuthService = require('../services/auth.service');

const CitizenModel = {
  // ===================================================================
  // CRÉATION DE COMPTE
  // ===================================================================

  /**
   * Crée le compte citoyen. Le mot de passe est toujours haché côté serveur.
   */
  create({ first_name, last_name, email, phone = null, password, preferred_language = 'fr' }) {
    const db = getDatabase();
    const id = crypto.randomUUID();
    const { salt, hash } = AuthService.hashPassword(password);
    const now = new Date().toISOString();

    const stmt = db.prepare(`
      INSERT INTO citizens (
        id, first_name, last_name, email, phone,
        password_hash, salt, preferred_language,
        account_status, email_verified,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active', 0, ?, ?)
    `);

    stmt.run(
      id,
      first_name.trim(),
      last_name.trim(),
      email,
      phone ? phone.trim() : null,
      hash,
      salt,
      preferred_language,
      now,
      now
    );

    return this.findById(id);
  },

  findByEmail(email) {
    const db = getDatabase();
    const stmt = db.prepare('SELECT * FROM citizens WHERE email = ?');
    return stmt.get(String(email).trim().toLowerCase());
  },

  findById(id) {
    const db = getDatabase();
    const stmt = db.prepare('SELECT * FROM citizens WHERE id = ?');
    return stmt.get(id);
  },

  /**
   * Vérifie un mot de passe en temps constant contre le hash stocké.
   */
  verifyPassword(citizen, password) {
    return AuthService.verifyPassword(password, citizen.salt, citizen.password_hash);
  },

  // ===================================================================
  // ÉCHECS DE CONNEXION ET VERROUILLAGE
  // ===================================================================

  recordLoginFailure(citizenId) {
    const db = getDatabase();
    const now = new Date().toISOString();
    const stmt = db.prepare(`
      UPDATE citizens
      SET failed_login_count = failed_login_count + 1,
          updated_at = ?
      WHERE id = ?
    `);
    stmt.run(now, citizenId);
    const c = this.findById(citizenId);
    // Verrouillage temporaire après 5 échecs, pour 15 minutes
    if (c && c.failed_login_count >= 5 && !c.locked_until) {
      const lockUntil = new Date(Date.now() + 15 * 60 * 1000).toISOString();
      db.prepare('UPDATE citizens SET locked_until = ?, updated_at = ? WHERE id = ?')
        .run(lockUntil, now, citizenId);
    }
  },

  resetLoginFailures(citizenId) {
    const db = getDatabase();
    const now = new Date().toISOString();
    db.prepare(`
      UPDATE citizens
      SET failed_login_count = 0, locked_until = NULL, last_login_at = ?, updated_at = ?
      WHERE id = ?
    `).run(now, now, citizenId);
  },

  isLocked(citizen) {
    if (!citizen || !citizen.locked_until) return false;
    return new Date(citizen.locked_until).getTime() > Date.now();
  },

  // ===================================================================
  // SESSIONS
  // ===================================================================

  createSession({ citizenId, token, expiresAt, ipAddress, userAgent }) {
    const db = getDatabase();
    const stmt = db.prepare(`
      INSERT INTO citizen_sessions (
        session_token, citizen_id, expires_at, created_at, ip_address, user_agent
      ) VALUES (?, ?, ?, ?, ?, ?)
    `);
    stmt.run(token, citizenId, expiresAt, new Date().toISOString(), ipAddress, userAgent);
    return token;
  },

  findValidSession(token) {
    const db = getDatabase();
    const stmt = db.prepare(`
      SELECT s.session_token, s.expires_at,
             c.id as citizen_id, c.first_name, c.last_name, c.email,
             c.preferred_language, c.account_status
      FROM citizen_sessions s
      JOIN citizens c ON s.citizen_id = c.id
      WHERE s.session_token = ? AND s.expires_at > ? AND c.account_status = 'active'
    `);
    return stmt.get(token, new Date().toISOString());
  },

  deleteSession(token) {
    const db = getDatabase();
    db.prepare('DELETE FROM citizen_sessions WHERE session_token = ?').run(token);
  },

  deleteAllSessionsForCitizen(citizenId) {
    const db = getDatabase();
    db.prepare('DELETE FROM citizen_sessions WHERE citizen_id = ?').run(citizenId);
  },

  // ===================================================================
  // PROFIL
  // ===================================================================

  updateProfile(citizenId, { first_name, last_name, phone, preferred_language }) {
    const db = getDatabase();
    const now = new Date().toISOString();
    const stmt = db.prepare(`
      UPDATE citizens
      SET first_name = ?, last_name = ?, phone = ?,
          preferred_language = ?, updated_at = ?
      WHERE id = ?
    `);
    stmt.run(
      first_name.trim(),
      last_name.trim(),
      phone ? phone.trim() : null,
      preferred_language,
      now,
      citizenId
    );
    return this.findById(citizenId);
  },

  updatePassword(citizenId, newPassword) {
    const db = getDatabase();
    const { salt, hash } = AuthService.hashPassword(newPassword);
    const now = new Date().toISOString();
    db.prepare(`
      UPDATE citizens
      SET password_hash = ?, salt = ?, updated_at = ?
      WHERE id = ?
    `).run(hash, salt, now, citizenId);
  },

  // ===================================================================
  // JETONS DE RÉINITIALISATION DE MOT DE PASSE
  // ===================================================================

  createPasswordResetToken(citizenId) {
    const db = getDatabase();
    const token = AuthService.generateSessionToken();
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();
    const stmt = db.prepare(`
      INSERT INTO password_reset_tokens (token, citizen_id, expires_at, used, created_at)
      VALUES (?, ?, ?, 0, ?)
    `);
    stmt.run(token, citizenId, expiresAt, new Date().toISOString());
    return token;
  },

  findValidResetToken(token) {
    const db = getDatabase();
    const stmt = db.prepare(`
      SELECT * FROM password_reset_tokens
      WHERE token = ? AND used = 0 AND expires_at > ?
    `);
    return stmt.get(token, new Date().toISOString());
  },

  markResetTokenUsed(token) {
    const db = getDatabase();
    db.prepare('UPDATE password_reset_tokens SET used = 1 WHERE token = ?').run(token);
  },

  deleteResetTokensForCitizen(citizenId) {
    const db = getDatabase();
    db.prepare('DELETE FROM password_reset_tokens WHERE citizen_id = ?').run(citizenId);
  }
};

module.exports = CitizenModel;