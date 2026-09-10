/**
 * Contrôleur des réclamations et signalements citoyens
 * Commune de Tataouine Sud
 */

const ReclamationModel = require('../models/reclamation.model');
const { validateReclamation } = require('../middleware/validator');
const SecurityMiddleware = require('../middleware/security');
const CitizenAuth = require('../middleware/citizen.auth');

const ReclamationController = {
  /**
   * Traitement de la soumission d'une nouvelle réclamation
   * POST /api/reclamations
   * Si le citoyen est connecté (cookie de session valide), la requête est
   * automatiquement liée à son citizen_id côté serveur (jamais côté client).
   */
  async submit(req, res, body) {
    try {
      // 1. Validation stricte et nettoyage
      const validation = validateReclamation(body);
      if (!validation.isValid) {
        res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({
          success: false,
          message: 'Certaines informations sont invalides.',
          errors: validation.errors
        }));
        SecurityMiddleware.logRequest({
          method: 'POST',
          url: '/api/reclamations',
          status: 400,
          ip: req.socket.remoteAddress || '127.0.0.1'
        });
        return;
      }

      // 2. Association au citoyen connecté (déterminée PAR LE SERVEUR)
      //    Le champ citizenId n'est jamais accepté depuis le navigateur :
      //    la liste blanche du validateur le rejette de toute façon.
      if (req.headers.cookie) {
        const session = await CitizenAuth.requireAuth(req, res, { isPage: false });
        if (session) {
          validation.sanitized.citizenId = session.id;
        }
      }

      // 3. Enregistrement en base de données
      const record = ReclamationModel.create(validation.sanitized);

      // 3. Réponse standardisée de succès
      const linkedToAccount = !!(validation.sanitized.citizenId);
      res.writeHead(201, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({
        success: true,
        message: 'Votre demande a été enregistrée.',
        reference: record.reference,
        status: record.status,
        linkedToAccount,
        espaceUrl: linkedToAccount ? '/espace-citoyen' : null
      }));

      // 4. Journalisation anonymisée
      SecurityMiddleware.logRequest({
        method: 'POST',
        url: '/api/reclamations',
        status: 201,
        ip: req.socket.remoteAddress || '127.0.0.1',
        reference: record.reference
      });
    } catch (error) {
      // 5. Gestion des erreurs sans fuite d'informations sensibles
      console.error('[ERREUR INTERNE]', error.message);
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({
        success: false,
        message: 'Une erreur interne est survenue lors de l\'enregistrement. Veuillez réessayer ultérieurement.',
        errors: { serveur: 'Service temporairement indisponible.' }
      }));
      SecurityMiddleware.logRequest({
        method: 'POST',
        url: '/api/reclamations',
        status: 500,
        ip: req.socket.remoteAddress || '127.0.0.1'
      });
    }
  },

  /**
   * Consultation publique sécurisée du statut d'un récépissé (sans données sensibles)
   * GET /api/reclamations/:reference
   */
  async getStatusByReference(req, res, reference) {
    try {
      const record = ReclamationModel.findByReference(reference);
      if (!record || record.is_archived) {
        res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({
          success: false,
          message: 'Aucun enregistrement correspondant à cette référence n\'a été trouvé.'
        }));
        return;
      }

      // Renvoyer uniquement les données publiques non sensibles pour le citoyen
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({
        success: true,
        reference: record.reference,
        typeDemande: record.type_demande,
        quartier: record.quartier,
        status: record.status,
        createdAt: record.created_at
      }));
    } catch (error) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({
        success: false,
        message: 'Erreur lors de la consultation du statut.'
      }));
    }
  },

  // ===================================================================
  // ESPACE CITOYEN - REQUÊTES
  // ===================================================================

  /**
   * Liste les requêtes du citoyen connecté.
   * La propriété est vérifiée côté serveur via le citizen_id de la session.
   * GET /api/citoyen/requetes
   */
  async listCitizen(req, res, query = {}) {
    const citizen = await CitizenAuth.requireAuth(req, res, { isPage: false });
    if (!citizen) return; // 401 déjà écrit

    try {
      const status = (query.status && String(query.status)) || 'toutes';
      const limit = Math.min(Math.max(parseInt(query.limit, 10) || 50, 1), 100);
      const offset = Math.max(parseInt(query.offset, 10) || 0, 0);

      const records = ReclamationModel.listByCitizen(citizen.id, { status, limit, offset });

      const data = records.map(r => ({
        reference: r.reference,
        typeDemande: r.type_demande,
        quartier: r.quartier,
        status: r.status,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
        description: r.description,
        folderUrl: `/espace-citoyen/requetes/${r.reference}`
      }));

      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ success: true, count: data.length, data }));
    } catch (error) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ success: false, message: 'Erreur lors de la récupération de vos requêtes.' }));
    }
  },

  /**
   * Détail d'une requête : retourné UNIQUEMENT si elle appartient au citoyen.
   * GET /api/citoyen/requetes/:reference
   */
  async getCitizenDetail(req, res, reference) {
    const citizen = await CitizenAuth.requireAuth(req, res, { isPage: false });
    if (!citizen) return;

    try {
      const record = ReclamationModel.findForCitizen(citizen.id, reference);
      if (!record) {
        res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({
          success: false,
          message: 'Requête introuvable ou ne vous appartenant pas. Vous ne pouvez consulter que vos propres requêtes.'
        }));
        return;
      }

      // Seules les informations communicables au citoyen sont renvoyées.
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({
        success: true,
        data: {
          reference: record.reference,
          typeDemande: record.type_demande,
          quartier: record.quartier,
          adresseIncident: record.adresse_incident,
          description: record.description,
          status: record.status,
          createdAt: record.created_at,
          updatedAt: record.updated_at,
          historiquePublic: [
            {
              date: record.created_at,
              statut: 'demarrage',
              label: 'Requête déposée',
              description: 'Votre demande a été enregistrée et prise en compte.'
            }
          ]
        }
      }));
    } catch (error) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ success: false, message: 'Erreur lors de la consultation de la requête.' }));
    }
  },

  /**
   * Compteurs par statut pour le tableau de bord (uniquement pour ce citoyen).
   * GET /api/citoyen/statistiques
   */
  async citizenStats(req, res) {
    const citizen = await CitizenAuth.requireAuth(req, res, { isPage: false });
    if (!citizen) return;

    try {
      const counts = ReclamationModel.countByStatusForCitizen(citizen.id);
      const recent = ReclamationModel.listByCitizen(citizen.id, { limit: 5, offset: 0 });

      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({
        success: true,
        stats: counts,
        recent: recent.map(r => ({
          reference: r.reference,
          typeDemande: r.type_demande,
          status: r.status,
          createdAt: r.created_at
        }))
      }));
    } catch (error) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ success: false, message: 'Erreur lors du calcul des statistiques.' }));
    }
  }
};

module.exports = ReclamationController;
