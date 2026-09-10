/**
 * Routes d'Administration et Sécurité
 * Commune de Tataouine Sud
 */

const AdminController = require('../controllers/admin.controller');

async function handleAdminRoutes(req, res, pathname, query, body) {
  // 1. POST /api/admin/login
  if (pathname === '/api/admin/login' && req.method === 'POST') {
    await AdminController.login(req, res, body);
    return true;
  }

  // 2. POST /api/admin/logout
  if (pathname === '/api/admin/logout' && req.method === 'POST') {
    await AdminController.logout(req, res);
    return true;
  }

  // 3. GET /api/admin/me
  if (pathname === '/api/admin/me' && req.method === 'GET') {
    await AdminController.me(req, res);
    return true;
  }

  // 4. GET /api/admin/reclamations/export (doit précéder :idOrRef)
  if (pathname === '/api/admin/reclamations/export' && req.method === 'GET') {
    await AdminController.exportData(req, res, query);
    return true;
  }

  // 5. GET /api/admin/reclamations
  if (pathname === '/api/admin/reclamations' && req.method === 'GET') {
    await AdminController.listReclamations(req, res, query);
    return true;
  }

  // 6. PATCH /api/admin/reclamations/:id/status
  const statusMatch = pathname.match(/^\/api\/admin\/reclamations\/([A-Za-z0-9-]+)\/status$/);
  if (statusMatch && (req.method === 'PATCH' || req.method === 'POST')) {
    const idOrRef = statusMatch[1];
    await AdminController.updateStatus(req, res, idOrRef, body);
    return true;
  }

  // 7. GET /api/admin/reclamations/:id
  const detailMatch = pathname.match(/^\/api\/admin\/reclamations\/([A-Za-z0-9-]+)$/);
  if (detailMatch && req.method === 'GET') {
    const idOrRef = detailMatch[1];
    await AdminController.getReclamationDetail(req, res, idOrRef);
    return true;
  }

  // 8. GET /api/admin/audit-logs
  if (pathname === '/api/admin/audit-logs' && req.method === 'GET') {
    await AdminController.getAuditLogs(req, res, query);
    return true;
  }

  return false;
}

module.exports = { handleAdminRoutes };
