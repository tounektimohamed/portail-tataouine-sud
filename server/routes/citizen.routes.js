/**
 * Routes API Espace Citoyen
 * Commune de Tataouine Sud
 */

const CitizenController = require('../controllers/citizen.controller');
const ReclamationController = require('../controllers/reclamation.controller');

async function handleCitizenRoutes(req, res, pathname, query, body) {
  // --- AUTHENTIFICATION ---

  // POST /api/citoyen/inscription
  if (pathname === '/api/citoyen/inscription' && req.method === 'POST') {
    await CitizenController.register(req, res, body);
    return true;
  }

  // POST /api/citoyen/connexion
  if (pathname === '/api/citoyen/connexion' && req.method === 'POST') {
    await CitizenController.login(req, res, body);
    return true;
  }

  // POST /api/citoyen/deconnexion
  if (pathname === '/api/citoyen/deconnexion' && req.method === 'POST') {
    await CitizenController.logout(req, res);
    return true;
  }

  // GET /api/citoyen/session (consultation de la session actuelle)
  if (pathname === '/api/citoyen/session' && req.method === 'GET') {
    await CitizenController.me(req, res);
    return true;
  }

  // POST /api/citoyen/mot-de-passe-oublie (demande)
  if (pathname === '/api/citoyen/mot-de-passe-oublie' && req.method === 'POST') {
    await CitizenController.forgotPassword(req, res, body);
    return true;
  }

  // POST /api/citoyen/reinitialisation-mot-de-passe (avec jeton)
  if (pathname === '/api/citoyen/reinitialisation-mot-de-passe' && req.method === 'POST') {
    await CitizenController.resetPassword(req, res, body);
    return true;
  }

  // --- ESPACE CITOYEN (session requise) ---

  // GET /api/citoyen/profil
  if (pathname === '/api/citoyen/profil' && req.method === 'GET') {
    await CitizenController.getProfile(req, res);
    return true;
  }

  // PATCH /api/citoyen/profil
  if (pathname === '/api/citoyen/profil' && req.method === 'PATCH') {
    await CitizenController.updateProfile(req, res, body);
    return true;
  }

  // POST /api/citoyen/changer-mot-de-passe
  if (pathname === '/api/citoyen/changer-mot-de-passe' && req.method === 'POST') {
    await CitizenController.changePassword(req, res, body);
    return true;
  }

  // --- REQUÊTES DU CITOYEN ---

  // GET /api/citoyen/requetes (liste des requêtes du citoyen)
  if (pathname === '/api/citoyen/requetes' && req.method === 'GET') {
    await ReclamationController.listCitizen(req, res, query);
    return true;
  }

  // GET /api/citoyen/requetes/:reference (détail d'une requête appartenant au citoyen)
  const reqMatch = pathname.match(/^\/api\/citoyen\/requetes\/([A-Za-z0-9-]+)$/);
  if (reqMatch && req.method === 'GET') {
    await ReclamationController.getCitizenDetail(req, res, reqMatch[1]);
    return true;
  }

  // GET /api/citoyen/statistiques (compteurs pour le tableau de bord)
  if (pathname === '/api/citoyen/statistiques' && req.method === 'GET') {
    await ReclamationController.citizenStats(req, res);
    return true;
  }

  return false;
}

module.exports = { handleCitizenRoutes };