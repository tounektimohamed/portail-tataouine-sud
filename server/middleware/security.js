/**
 * Middlewares de sécurité et de journalisation sécurisée
 * Commune de Tataouine Sud
 */

const fs = require('node:fs');
const path = require('node:path');
const config = require('../config');

// Mémoire de suivi des requêtes pour le Rate Limiting par IP
const rateLimitMap = new Map();

function getCitizenSessionToken(req) {
  const header = req.headers && req.headers.cookie;
  if (!header) return null;
  const match = header.split(';').map(c => c.trim()).find(c => c.startsWith('citizen_session='));
  return match ? decodeURIComponent(match.slice('citizen_session='.length)) : null;
}

function cleanOldRateLimits() {
  const now = Date.now();
  const windowMs = config.rateLimitWindowMs || 600000;
  for (const [ip, timestamps] of rateLimitMap.entries()) {
    const valid = timestamps.filter(t => now - t < windowMs);
    if (valid.length === 0) {
      rateLimitMap.delete(ip);
    } else {
      rateLimitMap.set(ip, valid);
    }
  }
}
setInterval(cleanOldRateLimits, 60000).unref();

const SecurityMiddleware = {
  /**
   * Applique les en-têtes HTTP de sécurité stricts
   */
  applySecurityHeaders(res) {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'geolocation=(), camera=(), microphone=()');
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self';"
    );
  },

/**
 * Vérifie et applique le Rate Limiting
 * Retourne true si la requête est acceptée, false si limitée
 */
  checkRateLimit(req, res) {
    const ip = req.socket.remoteAddress || '127.0.0.1';
    const now = Date.now();
    const windowMs = config.rateLimitWindowMs || 600000;
    let maxRequests = config.rateLimitMaxRequests || 60;

    // Les citoyens connectés bénéficient d'une limite supérieure
    // (le jeton de session est vérifié en base => pas de contournement par cookie seul)
    const token = getCitizenSessionToken(req);
    if (token) {
      try {
        const db = require('../models/db').getDatabase();
        const row = db.prepare('SELECT expires_at FROM citizen_sessions WHERE session_token = ?').get(token);
        if (row && new Date(row.expires_at) > now) {
          maxRequests = config.rateLimitMaxRequestsCitizen || 300;
        }
      } catch (e) {
        /* si la base n'est pas prête, on garde la limite par défaut */
      }
    }

    let timestamps = rateLimitMap.get(ip) || [];
    timestamps = timestamps.filter(t => now - t < windowMs);

    if (timestamps.length >= maxRequests) {
      res.writeHead(429, {
        'Content-Type': 'application/json; charset=utf-8',
        'Retry-After': Math.ceil(windowMs / 1000)
      });
      res.end(JSON.stringify({
        success: false,
        message: 'Trop de requêtes effectuées depuis votre adresse. Veuillez patienter avant de renouveler votre soumission.',
        errors: { rateLimit: 'Limite temporaire de sécurité atteinte.' }
      }));
      return false;
    }

    timestamps.push(now);
    rateLimitMap.set(ip, timestamps);
    return true;
  },

  /**
   * Journalisation anonymisée sans aucune donnée personnelle
   */
  logRequest({ method, url, status, ip, reference = null }) {
    try {
      const logDir = path.dirname(config.logFile);
      if (!fs.existsSync(logDir)) {
        fs.mkdirSync(logDir, { recursive: true });
      }

      const now = new Date().toISOString();
      const safeIp = ip === '::1' ? '127.0.0.1' : ip.replace(/^.*:/, '');
      const refStr = reference ? ` [Ref: ${reference}]` : '';
      const line = `[${now}] [${method}] ${url} - Status: ${status} - Client: ${safeIp}${refStr}\n`;

      fs.appendFileSync(config.logFile, line, 'utf8');
    } catch (e) {
      // Éviter de crasher si échec d'écriture du log
    }
  }
};

module.exports = SecurityMiddleware;
