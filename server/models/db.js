/**
 * Gestionnaire de connexion SQLite natif (node:sqlite)
 * Commune de Tataouine Sud
 */

const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const config = require('../config');

// Schéma embarqué (secours pour l'environnement serverless Vercel :
// le fichier database/schema/001_initial_schema.sql n'est pas toujours
// inclus dans la lambda). Identique au schéma officiel du projet.
const EMBEDDED_SCHEMA = `
CREATE TABLE IF NOT EXISTS reclamations (
    id TEXT PRIMARY KEY,
    form_type TEXT NOT NULL DEFAULT 'reclamation',
    reference TEXT NOT NULL UNIQUE,
    citizen_id TEXT,
    type_demande TEXT NOT NULL,
    quartier TEXT NOT NULL,
    adresse_incident TEXT,
    description TEXT NOT NULL,
    nom_citoyen TEXT,
    contact_citoyen TEXT,
    rgpd_consent INTEGER NOT NULL DEFAULT 1,
    status TEXT NOT NULL DEFAULT 'nouveau',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    is_archived INTEGER NOT NULL DEFAULT 0,
    archived_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_reclamations_reference ON reclamations(reference);
CREATE INDEX IF NOT EXISTS idx_reclamations_status ON reclamations(status);
CREATE INDEX IF NOT EXISTS idx_reclamations_type_demande ON reclamations(type_demande);
CREATE INDEX IF NOT EXISTS idx_reclamations_quartier ON reclamations(quartier);
CREATE INDEX IF NOT EXISTS idx_reclamations_created_at ON reclamations(created_at);
CREATE INDEX IF NOT EXISTS idx_reclamations_is_archived ON reclamations(is_archived);
CREATE INDEX IF NOT EXISTS idx_reclamations_citizen_id ON reclamations(citizen_id);
CREATE TABLE IF NOT EXISTS admin_users (
    id TEXT PRIMARY KEY,
    username TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    salt TEXT NOT NULL,
    full_name TEXT NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('agent_municipal', 'responsable_service')),
    is_active INTEGER NOT NULL DEFAULT 1,
    last_login TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_admin_users_username ON admin_users(username);
CREATE INDEX IF NOT EXISTS idx_admin_users_role ON admin_users(role);
CREATE TABLE IF NOT EXISTS admin_sessions (
    session_token TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL,
    ip_address TEXT,
    user_agent TEXT
);
CREATE INDEX IF NOT EXISTS idx_admin_sessions_user_id ON admin_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_admin_sessions_expires_at ON admin_sessions(expires_at);
CREATE TABLE IF NOT EXISTS admin_audit_logs (
    id TEXT PRIMARY KEY,
    user_id TEXT,
    username TEXT,
    action TEXT NOT NULL,
    target_type TEXT,
    target_id TEXT,
    details TEXT,
    ip_address TEXT,
    created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_user_id ON admin_audit_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_action ON admin_audit_logs(action);
CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_created_at ON admin_audit_logs(created_at);
-- ===== TABLES CITOYENS (Phase auth) =====
CREATE TABLE IF NOT EXISTS citizens (
    id TEXT PRIMARY KEY,
    first_name TEXT NOT NULL,
    last_name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    phone TEXT,
    password_hash TEXT NOT NULL,
    salt TEXT NOT NULL,
    preferred_language TEXT NOT NULL DEFAULT 'fr' CHECK(preferred_language IN ('fr','ar')),
    account_status TEXT NOT NULL DEFAULT 'active' CHECK(account_status IN ('active','suspended','pending')),
    email_verified INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    last_login_at TEXT,
    failed_login_count INTEGER NOT NULL DEFAULT 0,
    locked_until TEXT
);
CREATE INDEX IF NOT EXISTS idx_citizens_email ON citizens(email);
CREATE TABLE IF NOT EXISTS citizen_sessions (
    session_token TEXT PRIMARY KEY,
    citizen_id TEXT NOT NULL REFERENCES citizens(id) ON DELETE CASCADE,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL,
    ip_address TEXT,
    user_agent TEXT
);
CREATE INDEX IF NOT EXISTS idx_citizen_sessions_citizen_id ON citizen_sessions(citizen_id);
CREATE INDEX IF NOT EXISTS idx_citizen_sessions_expires_at ON citizen_sessions(expires_at);
CREATE TABLE IF NOT EXISTS password_reset_tokens (
    token TEXT PRIMARY KEY,
    citizen_id TEXT NOT NULL REFERENCES citizens(id) ON DELETE CASCADE,
    expires_at TEXT NOT NULL,
    used INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_password_reset_tokens_citizen_id ON password_reset_tokens(citizen_id);
`;

let dbInstance = null;

// ========================================================================
// Migrations contrôlées pour bases existantes (aucune perte de données)
// ========================================================================
function runMigrations(db) {
  try {
    // Vérifier si la colonne citizen_id existe déjà dans reclamations
    const cols = db.prepare("PRAGMA table_info(reclamations)").all();
    const hasCitizenId = cols.some(c => c.name === 'citizen_id');
    if (!hasCitizenId) {
      db.exec("ALTER TABLE reclamations ADD COLUMN citizen_id TEXT");
      db.exec("CREATE INDEX IF NOT EXISTS idx_reclamations_citizen_id ON reclamations(citizen_id)");
      console.log('[MIGRATION] Colonne citizen_id ajoutée à reclamations (requêtes existantes conservées).');
    }
  } catch (e) {
    console.warn('[MIGRATION] Avertissement:', e.message);
  }
}

function getDatabase(customPath = null) {
  const dbPath = customPath || config.dbPath;

  if (dbInstance && !customPath) {
    return dbInstance;
  }

  // Vérifier que le répertoire parent existe
  const dir = path.dirname(dbPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys = ON;');
  try {
    db.exec('PRAGMA journal_mode = WAL;');
  } catch (e) {
    db.exec('PRAGMA journal_mode = DELETE;');
  }

  // S'assurer que le schéma est appliqué
  const schemaFile = path.join(config.rootDir, 'database', 'schema', '001_initial_schema.sql');
  if (fs.existsSync(schemaFile)) {
    const schemaSql = fs.readFileSync(schemaFile, 'utf8');
    db.exec(schemaSql);
  } else {
    db.exec(EMBEDDED_SCHEMA);
  }

  // Migration contrôlée : ajout de citizen_id sur les bases existantes
  // (SQLite n'accepte pas "ADD COLUMN IF NOT EXISTS")
  runMigrations(db);

  if (!customPath) {
    dbInstance = db;
  }

  return db;
}

function closeDatabase() {
  if (dbInstance) {
    try {
      dbInstance.close();
    } catch (e) {
      // ignore
    }
    dbInstance = null;
  }
}

module.exports = { getDatabase, closeDatabase };
