/**
 * Contrôleur des réclamations et signalements citoyens
 * Commune de Tataouine Sud
 */

const ReclamationModel = require('../models/reclamation.model');
const { validateReclamation } = require('../middleware/validator');
const SecurityMiddleware = require('../middleware/security');

const ReclamationController = {
  /**
   * Traitement de la soumission d'une nouvelle réclamation
   * POST /api/reclamations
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

      // 2. Enregistrement en base de données
      const record = ReclamationModel.create(validation.sanitized);

      // 3. Réponse standardisée de succès
      res.writeHead(201, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({
        success: true,
        message: 'Votre demande a été enregistrée.',
        reference: record.reference,
        status: record.status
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
  }
};

module.exports = ReclamationController;
