/**
 * Routes pour les réclamations citoyennes
 * Commune de Tataouine Sud
 */

const ReclamationController = require('../controllers/reclamation.controller');

async function handleReclamationRoutes(req, res, pathname, body) {
  // POST /api/reclamations
  if (pathname === '/api/reclamations' && req.method === 'POST') {
    await ReclamationController.submit(req, res, body);
    return true;
  }

  // GET /api/reclamations/:reference
  const match = pathname.match(/^\/api\/reclamations\/([A-Za-z0-9-]+)$/);
  if (match && req.method === 'GET') {
    const reference = match[1];
    await ReclamationController.getStatusByReference(req, res, reference);
    return true;
  }

  return false;
}

module.exports = { handleReclamationRoutes };
