/**
 * Serveur Principal Backend & Fichiers Statiques
 * Commune de Tataouine Sud
 * Conçu pour fonctionner nativement avec Node.js v22 sans dépendance externe
 */

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const url = require('node:url');

const config = require('./config');
const { getDatabase, closeDatabase } = require('./models/db');
const SecurityMiddleware = require('./middleware/security');
const AuthMiddleware = require('./middleware/auth');
const { routeApi } = require('./routes/api');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp',
  '.pdf': 'application/pdf',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf'
};

const ADMIN_UI_DIR = path.join(__dirname, 'admin_ui');

// Initialisation de la base de données au démarrage
try {
  getDatabase();
  console.log('[BASE] Connexion SQLite active initialisée.');
} catch (err) {
  console.error('[BASE] Erreur critique d\'initialisation SQLite :', err.message);
  process.exit(1);
}

const server = http.createServer(async (req, res) => {
  // 1. En-têtes de sécurité stricts sur chaque réponse
  SecurityMiddleware.applySecurityHeaders(res);

  const parsedUrl = url.parse(req.url, true);
  let pathname = decodeURIComponent(parsedUrl.pathname);

  // 2. Traitement des requêtes API REST (/api/*)
  if (pathname.startsWith('/api/')) {
    // Vérification du Rate Limiting global
    if (!SecurityMiddleware.checkRateLimit(req, res)) {
      return;
    }

    if (req.method === 'POST' || req.method === 'PATCH' || req.method === 'PUT') {
      let bodyData = '';
      let size = 0;

      req.on('data', chunk => {
        size += chunk.length;
        if (size > config.maxBodySizeBytes) {
          res.writeHead(413, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ success: false, message: 'Charge utile trop volumineuse (max 100 Ko).' }));
          req.destroy();
          return;
        }
        bodyData += chunk;
      });

      req.on('end', async () => {
        let body = {};
        if (bodyData) {
          try {
            body = JSON.parse(bodyData);
          } catch (e) {
            res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ success: false, message: 'Format JSON invalide.' }));
            return;
          }
        }
        await routeApi(req, res, pathname, parsedUrl.query, body);
      });
    } else {
      await routeApi(req, res, pathname, parsedUrl.query, {});
    }
    return;
  }

  // 3. Interface d'Administration Protégée (/admin/*)
  if (pathname.startsWith('/admin')) {
    // 3.1 Page de connexion (accessible publiquement)
    if (pathname === '/admin/login' || pathname === '/admin/login.html') {
      serveStaticFile(res, path.join(ADMIN_UI_DIR, 'login.html'), 'text/html; charset=utf-8');
      return;
    }

    // 3.2 Assets statiques de l'admin (CSS et JS)
    if (pathname === '/admin/assets/admin.css') {
      serveStaticFile(res, path.join(ADMIN_UI_DIR, 'admin.css'), 'text/css; charset=utf-8');
      return;
    }
    if (pathname === '/admin/assets/admin.js') {
      serveStaticFile(res, path.join(ADMIN_UI_DIR, 'admin.js'), 'application/javascript; charset=utf-8');
      return;
    }

    // 3.3 Pages protégées (/admin ou /admin/dashboard)
    if (pathname === '/admin' || pathname === '/admin/' || pathname === '/admin/dashboard' || pathname === '/admin/dashboard.html') {
      const user = await AuthMiddleware.requireAuth(req, res, { isPage: true });
      if (!user) return; // requireAuth a déjà redirigé vers /admin/login

      serveStaticFile(res, path.join(ADMIN_UI_DIR, 'dashboard.html'), 'text/html; charset=utf-8');
      return;
    }

    // Toute autre sous-route /admin non reconnue
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Ressource administrative introuvable.');
    return;
  }

  // 4. Service des fichiers statiques frontend publics (09_code_source)
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Méthode non autorisée.');
    return;
  }

  // Redirection racine vers index.html
  if (pathname === '/' || pathname === '') {
    pathname = '/index.html';
  }

  // ISOLATION DE SÉCURITÉ ABSOLUE :
  // Le serveur ne sert QUE les fichiers situés dans 09_code_source.
  // Interdiction absolue d'accéder à /database, /server, /config, etc.
  const safePath = path.normalize(pathname).replace(/^(\.\.[\/\\])+/, '');
  const filePath = path.join(config.publicDir, safePath);

  // Vérifier que le chemin résolu reste strictement dans config.publicDir
  if (!filePath.startsWith(config.publicDir)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Accès interdit.');
    return;
  }

  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end('<!DOCTYPE html><html><head><meta charset="utf-8"><title>404 - Page non trouvée</title></head><body style="font-family:sans-serif;text-align:center;padding:3rem;"><h1>404 - Document non trouvé</h1><p>La page demandée n\'existe pas sur le portail de Tataouine Sud.</p><a href="/">Retour à l\'accueil</a></body></html>');
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';

    // Interdire tout téléchargement direct de base de données ou de fichier exécutable
    if (['.db', '.sqlite', '.bak', '.sql', '.env', '.bat', '.sh', '.exe'].includes(ext)) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Type de fichier interdit.');
      return;
    }

    res.writeHead(200, {
      'Content-Type': contentType,
      'Content-Length': stats.size,
      'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=86400'
    });

    if (req.method === 'HEAD') {
      res.end();
      return;
    }

    const readStream = fs.createReadStream(filePath);
    readStream.pipe(res);
  });
});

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

// Arrêt propre
process.on('SIGINT', () => {
  console.log('\n[SERVEUR] Arrêt en cours...');
  closeDatabase();
  server.close(() => {
    console.log('[SERVEUR] Serveur arrêté proprement.');
    process.exit(0);
  });
});

process.on('SIGTERM', () => {
  closeDatabase();
  server.close(() => process.exit(0));
});

if (require.main === module) {
  server.listen(config.port, config.host, () => {
    console.log('====================================================');
    console.log('PORTAIL COMMUNAL DE TATAOUINE SUD - SERVEUR ACTIF');
    console.log(`URL locale      : http://${config.host}:${config.port}`);
    console.log(`Espace Admin    : http://${config.host}:${config.port}/admin/login`);
    console.log(`Base de données : ${config.dbPath}`);
    console.log(`Dossier public  : ${config.publicDir}`);
    console.log('====================================================');
  });
}

module.exports = server;
