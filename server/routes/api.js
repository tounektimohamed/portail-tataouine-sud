/**
 * Routeur central de l'API REST
 * Commune de Tataouine Sud
 */

const { handleReclamationRoutes } = require('./reclamation.routes');
const { handleAdminRoutes } = require('./admin.routes');
const { handleCitizenRoutes } = require('./citizen.routes');

async function routeApi(req, res, pathname, query, body) {
  // Routes d'administration sécurisée
  if (pathname.startsWith('/api/admin')) {
    const adminHandled = await handleAdminRoutes(req, res, pathname, query, body);
    if (adminHandled) return true;
  }

  // Routes citoyennes (inscription, connexion, espace personnel)
  const citizenHandled = await handleCitizenRoutes(req, res, pathname, query, body);
  if (citizenHandled) return true;

  // Routes publiques des réclamations citoyennes
  const handled = await handleReclamationRoutes(req, res, pathname, body);
  if (handled) return true;

  // Endpoint de vérification de santé (health check)
  if (pathname === '/api/health' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ status: 'ok', time: new Date().toISOString() }));
    return true;
  }

  // 404 pour toute autre route API
  if (pathname.startsWith('/api/')) {
    res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ success: false, message: 'Route API introuvable.' }));
    return true;
  }

  return false;
}

module.exports = { routeApi };
