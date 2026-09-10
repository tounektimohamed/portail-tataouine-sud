-- ====================================================================
-- Schéma SQL initial - Commune de Tataouine Sud
-- Base de données : SQLite 3 (node:sqlite)
-- Fichier : database/schema/001_initial_schema.sql
-- ====================================================================

-- 1. Table des réclamations et suggestions citoyennes
CREATE TABLE IF NOT EXISTS reclamations (
    id TEXT PRIMARY KEY,                       -- Identifiant unique UUID v4 généré côté serveur
    form_type TEXT NOT NULL DEFAULT 'reclamation', -- Type de formulaire pour traçabilité et extensibilité
    reference TEXT NOT NULL UNIQUE,            -- Référence publique officielle (ex: TAT-2026-REC-1042)
    citizen_id TEXT,                           -- Identifiant du citoyen connecté (NULL = requête invitée)
    type_demande TEXT NOT NULL,                -- Catégorie (voirie, eclairage, proprete, espaces-verts, suggestion, autre)
    quartier TEXT NOT NULL,                    -- Arrondissement / Imada (ville-sud, el-ghorghar, maztouria, rogba, bir-lahmar-sud)
    adresse_incident TEXT,                     -- Localisation précise ou point de repère
    description TEXT NOT NULL,                 -- Description détaillée (au moins 10 caractères)
    nom_citoyen TEXT,                          -- Nom & Prénom facultatif du citoyen
    contact_citoyen TEXT,                      -- Téléphone ou email facultatif de suivi
    rgpd_consent INTEGER NOT NULL DEFAULT 1,   -- Consentement au traitement conforme à la Loi n° 2004-63 (1 = accepté)
    status TEXT NOT NULL DEFAULT 'nouveau',    -- Statut : nouveau, recue, en_cours, traitee, classee, rejete
    created_at TEXT NOT NULL,                  -- Date et heure ISO 8601 UTC de création côté serveur
    updated_at TEXT NOT NULL,                  -- Date et heure ISO 8601 UTC de dernière mise à jour
    is_archived INTEGER NOT NULL DEFAULT 0,    -- Suppression logique / archivage (0 = actif, 1 = archivé)
    archived_at TEXT                           -- Date et heure d'archivage si applicable
);

-- Index pour optimiser les filtres et recherches administratives
CREATE INDEX IF NOT EXISTS idx_reclamations_reference ON reclamations(reference);
CREATE INDEX IF NOT EXISTS idx_reclamations_status ON reclamations(status);
CREATE INDEX IF NOT EXISTS idx_reclamations_type_demande ON reclamations(type_demande);
CREATE INDEX IF NOT EXISTS idx_reclamations_quartier ON reclamations(quartier);
CREATE INDEX IF NOT EXISTS idx_reclamations_created_at ON reclamations(created_at);
CREATE INDEX IF NOT EXISTS idx_reclamations_is_archived ON reclamations(is_archived);
CREATE INDEX IF NOT EXISTS idx_reclamations_citizen_id ON reclamations(citizen_id);

-- 1b. Migration contrôlée pour bases existantes : ajout citizen_id en douceur
-- (exécuté si la colonne n'existe pas déjà - SQLite ALTER TABLE est n° 2)
-- Dans SQLite, l'ajout doit se faire via "ALTER TABLE ADD COLUMN" :
-- Ligne traitée par server/models/migrations/add_citizen_id.js

-- 2. Table des comptes d'administration municipale
CREATE TABLE IF NOT EXISTS admin_users (
    id TEXT PRIMARY KEY,                       -- Identifiant unique UUID v4
    username TEXT NOT NULL UNIQUE,             -- Identifiant de connexion unique
    password_hash TEXT NOT NULL,               -- Hachage scrypt
    salt TEXT NOT NULL,                        -- Sel cryptographique aléatoire de 16 octets
    full_name TEXT NOT NULL,                   -- Nom et prénom de l'agent
    role TEXT NOT NULL CHECK(role IN ('agent_municipal', 'responsable_service')), -- Rôle RBAC
    is_active INTEGER NOT NULL DEFAULT 1,      -- Statut du compte (1 = actif, 0 = suspendu)
    last_login TEXT,                           -- Date de dernière connexion réussie
    created_at TEXT NOT NULL,                  -- Date de création du compte
    updated_at TEXT NOT NULL                   -- Date de dernière mise à jour
);

CREATE INDEX IF NOT EXISTS idx_admin_users_username ON admin_users(username);
CREATE INDEX IF NOT EXISTS idx_admin_users_role ON admin_users(role);

-- 3. Table des sessions actives sécurisées (Cookies HttpOnly)
CREATE TABLE IF NOT EXISTS admin_sessions (
    session_token TEXT PRIMARY KEY,            -- Jeton de session opaque aléatoire (32 octets hex)
    user_id TEXT NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
    expires_at TEXT NOT NULL,                  -- Date et heure ISO UTC d'expiration
    created_at TEXT NOT NULL,                  -- Date de création
    ip_address TEXT,                           -- Adresse IP du client pour détection d'anomalie
    user_agent TEXT                            -- User-Agent client
);

CREATE INDEX IF NOT EXISTS idx_admin_sessions_user_id ON admin_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_admin_sessions_expires_at ON admin_sessions(expires_at);

-- 4. Table des journaux d'audit des actions administratives
CREATE TABLE IF NOT EXISTS admin_audit_logs (
    id TEXT PRIMARY KEY,                       -- Identifiant unique UUID v4
    user_id TEXT,                              -- ID de l'agent (NULL si action anonyme échouée)
    username TEXT,                             -- Nom d'utilisateur de l'agent
    action TEXT NOT NULL,                      -- Action : LOGIN_SUCCESS, LOGIN_FAILED, LOGOUT, VIEW_DETAIL, UPDATE_STATUS, EXPORT_DATA
    target_type TEXT,                          -- reclamation, user, export, auth
    target_id TEXT,                            -- Référence ou ID de l'objet ciblé
    details TEXT,                              -- Détails au format JSON ou texte clair
    ip_address TEXT,                           -- Adresse IP source
    created_at TEXT NOT NULL                   -- Date et heure ISO UTC immuable
);

CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_user_id ON admin_audit_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_action ON admin_audit_logs(action);
CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_created_at ON admin_audit_logs(created_at);

-- ====================================================================
-- 5. Tables citoyens - Espace personnel
-- ====================================================================

-- 5.1 Comptes citoyens
CREATE TABLE IF NOT EXISTS citizens (
    id TEXT PRIMARY KEY,                       -- Identifiant interne non prédictible (UUID v4)
    first_name TEXT NOT NULL,                  -- Prénom
    last_name TEXT NOT NULL,                   -- Nom
    email TEXT NOT NULL UNIQUE,                -- Adresse électronique normalisée et unique
    phone TEXT,                                -- Téléphone facultatif
    password_hash TEXT NOT NULL,               -- Hachage scrypt (jamais de mot de passe en clair)
    salt TEXT NOT NULL,                        -- Sel cryptographique aléatoire de 16 octets
    preferred_language TEXT NOT NULL DEFAULT 'fr' CHECK(preferred_language IN ('fr','ar')),
    account_status TEXT NOT NULL DEFAULT 'active' CHECK(account_status IN ('active','suspended','pending')),
    email_verified INTEGER NOT NULL DEFAULT 0, -- 0 = non vérifié (aucun service email dans la démonstration)
    created_at TEXT NOT NULL,                  -- Date de création générée côté serveur
    updated_at TEXT NOT NULL,                  -- Date de dernière modification
    last_login_at TEXT,                        -- Date de dernière connexion
    failed_login_count INTEGER NOT NULL DEFAULT 0, -- Nombre d'échecs de connexion
    locked_until TEXT                          -- Verrouillage temporaire (anti-force brute)
);

CREATE INDEX IF NOT EXISTS idx_citizens_email ON citizens(email);

-- 5.2 Sessions citoyennes sécurisées (Cookies HttpOnly)
CREATE TABLE IF NOT EXISTS citizen_sessions (
    session_token TEXT PRIMARY KEY,            -- Jeton de session opaque (32 octets hex)
    citizen_id TEXT NOT NULL REFERENCES citizens(id) ON DELETE CASCADE,
    expires_at TEXT NOT NULL,                  -- Expiration (4 heures)
    created_at TEXT NOT NULL,                  -- Date de création
    ip_address TEXT,                           -- Adresse IP du client
    user_agent TEXT                            -- User-Agent client
);

CREATE INDEX IF NOT EXISTS idx_citizen_sessions_citizen_id ON citizen_sessions(citizen_id);
CREATE INDEX IF NOT EXISTS idx_citizen_sessions_expires_at ON citizen_sessions(expires_at);

-- 5.3 Jetons de réinitialisation de mot de passe (usage unique)
CREATE TABLE IF NOT EXISTS password_reset_tokens (
    token TEXT PRIMARY KEY,                    -- Jeton aléatoire sécurisé (32 octets hex)
    citizen_id TEXT NOT NULL REFERENCES citizens(id) ON DELETE CASCADE,
    expires_at TEXT NOT NULL,                  -- Date d'expiration (30 minutes)
    used INTEGER NOT NULL DEFAULT 0,           -- 0 = non utilisé, 1 = utilisé
    created_at TEXT NOT NULL                   -- Date de création
);

CREATE INDEX IF NOT EXISTS idx_password_reset_tokens_citizen_id ON password_reset_tokens(citizen_id);

-- ====================================================================
-- 6. INSERT / UPDATE de migration : les requêtes existantes restent intactes.
-- Aucune association automatique d'une requête historique à un citoyen.
-- ====================================================================
