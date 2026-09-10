/**
 * Adaptateur Serverless pour Vercel
 * Commune de Tataouine Sud - Déploiement Vercel
 *
 * Réutilise intégralement la logique du backend local (server/*)
 * en adaptant l'entrée HTTP native vers une fonction serverless.
 * La base SQLite est stockée dans /tmp (éphémère par cold start).
 */

const fs = require('node:fs');
const path = require('node:path');
const url = require('node:url');

// --- Overrides pour l'environnement serverless Vercel ---
if (!process.env.TATAOUINE_DB_PATH) {
  const fallback = path.join('/tmp', 'tataouine_sud.db');
  try {
    fs.mkdirSync(path.dirname(fallback), { recursive: true });
  } catch (e) { /* /tmp toujours disponible */ }
  process.env.TATAOUINE_DB_PATH = fallback;
}
if (!process.env.TATAOUINE_LOG_FILE) {
  process.env.TATAOUINE_LOG_FILE = path.join('/tmp', 'server.log');
}
process.env.NODE_ENV = process.env.NODE_ENV || 'production';

const config = require('../server/config');
const { getDatabase, closeDatabase } = require('../server/models/db');
const SecurityMiddleware = require('../server/middleware/security');
const AuthMiddleware = require('../server/middleware/auth');
const CitizenAuth = require('../server/middleware/citizen.auth');
const AdminModel = require('../server/models/admin.model');
const { routeApi } = require('../server/routes/api');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon'
};

const ADMIN_UI_DIR = path.join(__dirname, '..', 'server', 'admin_ui');
const PUBLIC_DIR = path.join(__dirname, '..', 'public');

// Initialisation de la base + schéma
getDatabase();

// Compte administrateur par défaut (uniquement si aucun compte n'existe)
function seedAdmin() {
  try {
    if (AdminModel.countAdmins() > 0) return;
    const username = process.env.ADMIN_USER || 'admin';
    const password = process.env.ADMIN_PASSWORD || 'TataouineSud#2026';
    AdminModel.createAdminUser({
      username,
      password,
      fullName: 'Administrateur Municipal',
      role: 'responsable_service'
    });
    console.log('[SEED] Compte administrateur initial créé.');
  } catch (e) {
    console.error('[SEED] Impossible de créer le compte admin :', e.message);
  }
}
seedAdmin();

/**
 * Lecture du corps de requête (JSON) compatible Vercel / Node brut
 */
function readBody(req) {
  return new Promise((resolve) => {
    const limit = config.maxBodySizeBytes || 100 * 1024;

    if (Buffer.isBuffer(req.body)) {
      try { resolve(req.body.length ? JSON.parse(req.body.toString('utf8')) : {}); }
      catch (e) { resolve({}); }
      return;
    }
    if (typeof req.body === 'string') {
      try { resolve(req.body ? JSON.parse(req.body) : {}); }
      catch (e) { resolve({}); }
      return;
    }
    if (req.body && typeof req.body === 'object') {
      resolve(req.body);
      return;
    }

    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > limit) req.destroy();
    });
    req.on('end', () => {
      try { resolve(raw ? JSON.parse(raw) : {}); }
      catch (e) { resolve({}); }
    });
    req.on('error', () => resolve({}));
  });
}

function serveStaticFile(res, filePath, contentType) {
  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Fichier introuvable.');
      return;
    }
    res.writeHead(200, {
      'Content-Type': contentType,
      'Content-Length': stats.size,
      'Cache-Control': 'no-cache, no-store, must-revalidate'
    });
    fs.createReadStream(filePath).pipe(res);
  });
}

function serveAdmin(res, req, pathname) {
  if (pathname === '/admin/login' || pathname === '/admin/login.html') {
    serveStaticFile(res, path.join(ADMIN_UI_DIR, 'login.html'), 'text/html; charset=utf-8');
    return;
  }
  if (pathname === '/admin/assets/admin.css') {
    serveStaticFile(res, path.join(ADMIN_UI_DIR, 'admin.css'), 'text/css; charset=utf-8');
    return;
  }
  if (pathname === '/admin/assets/admin.js') {
    serveStaticFile(res, path.join(ADMIN_UI_DIR, 'admin.js'), 'application/javascript; charset=utf-8');
    return;
  }
  if (pathname === '/admin' || pathname === '/admin/' || pathname === '/admin/dashboard' || pathname === '/admin/dashboard.html') {
    AuthMiddleware.requireAuth(req, res, { isPage: true }).then((user) => {
      if (!user) return;
      serveStaticFile(res, path.join(ADMIN_UI_DIR, 'dashboard.html'), 'text/html; charset=utf-8');
    });
    return;
  }
  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Ressource administrative introuvable.');
}

function serveCitizenPage(res, req, pathname) {
  // Pages privées de l'espace citoyen : la session est vérifiée côté serveur.
  // Aucune page privée n'est servie sans session valide (aucun masquage frontend).
  const protectedPages = {
    '/espace-citoyen': 'espace-citoyen.html',
    '/espace-citoyen/': 'espace-citoyen.html',
    '/espace-citoyen/requetes': 'espace-citoyen-requetes.html',
    '/espace-citoyen/requetes/': 'espace-citoyen-requetes.html',
    '/espace-citoyen/profil': 'espace-citoyen-profil.html',
    '/espace-citoyen/profil/': 'espace-citoyen-profil.html'
  };

  // Détail d'une requête précise (/espace-citoyen/requetes/:reference)
  const detailMatch = pathname.match(/^\/espace-citoyen\/requetes\/([A-Za-z0-9-]+)$/);

  const pageFile = protectedPages[pathname] || (detailMatch ? 'espace-citoyen-detail.html' : null);
  if (!pageFile) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Page introuvable.');
    return;
  }

  CitizenAuth.requireAuth(req, res, { isPage: true }).then((citizen) => {
    if (!citizen) return; // requireAuth a déjà redirigé vers /connexion
    serveStaticFile(res, path.join(PUBLIC_DIR, pageFile), 'text/html; charset=utf-8');
  });
}

/**
 * Entrée principale serverless (appelée par Vercel avec req/res Node)
 */
async function handler(req, res) {
  SecurityMiddleware.applySecurityHeaders(res);

  const forwardedIp = (req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  if (!req.socket) req.socket = {};
  req.socket.remoteAddress = forwardedIp || req.socket.remoteAddress || '127.0.0.1';

  let pathname;
  try {
    pathname = decodeURIComponent(url.parse(req.url, true).pathname);
  } catch (e) {
    pathname = '/';
  }
  const parsedUrl = url.parse(req.url, true);

  // Routes API REST
  if (pathname.startsWith('/api/')) {
    if (!SecurityMiddleware.checkRateLimit(req, res)) return;
    const body = await readBody(req);
    await routeApi(req, res, pathname, parsedUrl.query, body);
    return;
  }

  // Interface d'administration
  if (pathname.startsWith('/admin')) {
    serveAdmin(res, req, pathname);
    return;
  }

  // Espace citoyen (pages privées protégées côté serveur)
  if (pathname.startsWith('/espace-citoyen')) {
    serveCitizenPage(res, req, pathname);
    return;
  }

  // Fallback statique local (les fichiers de public/ sont servis par la CDN Vercel
  // en production ; ce repli permet uniquement les tests en local)
  const directPublicFile = pathname === '/' ? 'index.html' : pathname.replace(/^\//, '');
  let publicFilePath = path.join(PUBLIC_DIR, directPublicFile);
  if (!pathname.includes('..') && !fs.existsSync(publicFilePath) && !path.extname(directPublicFile)) {
    const withHtml = path.join(PUBLIC_DIR, directPublicFile + '.html');
    if (fs.existsSync(withHtml) && fs.statSync(withHtml).isFile()) publicFilePath = withHtml;
  }
  if (!pathname.includes('..') && fs.existsSync(publicFilePath) && fs.statSync(publicFilePath).isFile()) {
    const ext = path.extname(publicFilePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    serveStaticFile(res, publicFilePath, contentType);
    return;
  }

  // En Vercel, les fichiers statiques sont servis par la CDN (public/),
  // uniquement une redirection propre pour la racine
  res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end('<!DOCTYPE html><html><head><meta charset="utf-8"><title>404</title></head><body><h1>404</h1><p><a href="/">Retour au portail</a></p></body></html>');
}

module.exports = handler;

// Permet un test local simple : node api/server.js
if (require.main === module) {
  const http = require('node:http');
  const server = http.createServer((req, res) => {
    handler(req, res).catch(() => {
      res.writeHead(500, { 'Content-Type': 'text/plain' });
      res.end('Erreur interne');
    });
  });
  const port = process.env.PORT || 4114;
  server.listen(port, () => {
    console.log(`Test local : http://127.0.0.1:${port}`);
  });
  process.on('SIGINT', () => {
    closeDatabase();
    server.close(() => process.exit(0));
  });
}