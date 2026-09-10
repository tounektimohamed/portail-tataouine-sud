/**
 * Middleware d'Authentification et de Sécurité Administrative
 * Commune de Tataouine Sud
 */

const AdminModel = require('../models/admin.model');

// Suivi des échecs de connexion pour contrer la force brute (IP & Username)
const failedAttemptsMap = new Map();
const BRUTE_FORCE_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MAX_FAILED_ATTEMPTS = 5;

function parseCookies(cookieHeader) {
  const list = {};
  if (!cookieHeader) return list;
  cookieHeader.split(';').forEach(cookie => {
    let [name, ...rest] = cookie.split('=');
    name = name.trim();
    if (!name) return;
    const value = rest.join('=').trim();
    list[name] = decodeURIComponent(value);
  });
  return list;
}

const AuthMiddleware = {
  /**
   * Vérifie si le client est temporairement bloqué pour force brute
   */
  checkLoginRateLimit(ip, username = '') {
    const now = Date.now();
    const key = `${ip}_${username.trim().toLowerCase()}`;

    let record = failedAttemptsMap.get(key);
    if (!record) return { isBlocked: false, remainingAttempts: MAX_FAILED_ATTEMPTS };

    // Nettoyer les tentatives périmées
    record.timestamps = record.timestamps.filter(t => now - t < BRUTE_FORCE_WINDOW_MS);

    if (record.timestamps.length >= MAX_FAILED_ATTEMPTS) {
      const waitTimeMinutes = Math.ceil((record.timestamps[0] + BRUTE_FORCE_WINDOW_MS - now) / 60000);
      return { isBlocked: true, waitTimeMinutes };
    }

    return { isBlocked: false, remainingAttempts: MAX_FAILED_ATTEMPTS - record.timestamps.length };
  },

  /**
   * Enregistre un échec de connexion
   */
  recordFailedLogin(ip, username = '') {
    const now = Date.now();
    const key = `${ip}_${username.trim().toLowerCase()}`;
    let record = failedAttemptsMap.get(key) || { timestamps: [] };
    record.timestamps.push(now);
    failedAttemptsMap.set(key, record);
  },

  /**
   * Réinitialise les échecs lors d'une connexion réussie
   */
  resetFailedLogins(ip, username = '') {
    const key = `${ip}_${username.trim().toLowerCase()}`;
    failedAttemptsMap.delete(key);
  },

  /**
   * Attribue le cookie de session sécurisé HttpOnly
   */
  setSessionCookie(res, token) {
    const isSecure = process.env.NODE_ENV === 'production';
    const secureFlag = isSecure ? '; Secure' : '';
    // Cookie HttpOnly, SameSite=Strict, durée 4 heures (14400 secondes)
    res.setHeader('Set-Cookie', `admin_session=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=14400${secureFlag}`);
  },

  /**
   * Supprime le cookie de session lors de la déconnexion
   */
  clearSessionCookie(res) {
    res.setHeader('Set-Cookie', 'admin_session=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0');
  },

  /**
   * Middleware d'authentification obligatoire pour les routes protégées
   * @param {object} options - { requiredRole: string|null, isPage: boolean }
   */
  async requireAuth(req, res, options = { requiredRole: null, isPage: false }) {
    const cookies = parseCookies(req.headers.cookie);
    const token = cookies.admin_session;

    if (!token) {
      if (options.isPage) {
        res.writeHead(302, { 'Location': '/admin/login' });
        res.end();
      } else {
        res.writeHead(401, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ success: false, message: 'Authentification requise pour accéder à cette ressource.' }));
      }
      return null;
    }

    const session = AdminModel.findValidSession(token);
    if (!session) {
      AuthMiddleware.clearSessionCookie(res);
      if (options.isPage) {
        res.writeHead(302, { 'Location': '/admin/login' });
        res.end();
      } else {
        res.writeHead(401, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ success: false, message: 'Session invalide ou expirée. Veuillez vous reconnecter.' }));
      }
      return null;
    }

    // Contrôle RBAC si un rôle spécifique est exigé
    if (options.requiredRole && session.role !== options.requiredRole) {
      res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ success: false, message: 'Droits insuffisants pour effectuer cette opération.' }));
      return null;
    }

    req.adminUser = {
      id: session.user_id,
      username: session.username,
      fullName: session.full_name,
      role: session.role
    };
    req.sessionToken = token;

    return req.adminUser;
  }
};

module.exports = AuthMiddleware;
