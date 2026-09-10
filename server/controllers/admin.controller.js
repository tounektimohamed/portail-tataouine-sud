/**
 * Contrôleur d'Administration et Sécurité
 * Commune de Tataouine Sud
 */

const AdminModel = require('../models/admin.model');
const AuthService = require('../services/auth.service');
const AuthMiddleware = require('../middleware/auth');

const AdminController = {
  /**
   * Connexion administrative sécurisée
   * POST /api/admin/login
   */
  async login(req, res, body) {
    const ip = req.socket.remoteAddress || '127.0.0.1';
    const { username, password } = body || {};

    if (!username || !password) {
      res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ success: false, message: 'Identifiant et mot de passe requis.' }));
      return;
    }

    // 1. Contrôle anti-bruteforce
    const rateCheck = AuthMiddleware.checkLoginRateLimit(ip, username);
    if (rateCheck.isBlocked) {
      AdminModel.logAction({
        action: 'LOGIN_BLOCKED_BRUTE_FORCE',
        details: `Blocage IP après trop d'échecs (${username})`,
        ipAddress: ip
      });
      res.writeHead(429, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({
        success: false,
        message: `Compte temporairement verrouillé pour des raisons de sécurité. Veuillez réessayer dans ${rateCheck.waitTimeMinutes} minute(s).`
      }));
      return;
    }

    // 2. Recherche du compte utilisateur
    const user = AdminModel.findAdminByUsername(username);
    if (!user || user.is_active !== 1) {
      AuthMiddleware.recordFailedLogin(ip, username);
      AdminModel.logAction({
        action: 'LOGIN_FAILED',
        details: `Tentative avec identifiant inexistant ou inactif : ${username}`,
        ipAddress: ip
      });
      res.writeHead(401, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({
        success: false,
        message: 'Identifiant ou mot de passe incorrect.',
        remainingAttempts: rateCheck.remainingAttempts - 1
      }));
      return;
    }

    // 3. Vérification du mot de passe avec scrypt en temps constant
    const isMatch = AuthService.verifyPassword(password, user.salt, user.password_hash);
    if (!isMatch) {
      AuthMiddleware.recordFailedLogin(ip, username);
      AdminModel.logAction({
        userId: user.id,
        username: user.username,
        action: 'LOGIN_FAILED',
        details: 'Mot de passe invalide',
        ipAddress: ip
      });
      res.writeHead(401, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({
        success: false,
        message: 'Identifiant ou mot de passe incorrect.',
        remainingAttempts: rateCheck.remainingAttempts - 1
      }));
      return;
    }

    // 4. Succès de connexion
    AuthMiddleware.resetFailedLogins(ip, username);
    AdminModel.updateLastLogin(user.id);

    const token = AuthService.generateSessionToken();
    const expiresAt = AuthService.getSessionExpiration(4); // 4 heures
    const userAgent = req.headers['user-agent'] || '';

    AdminModel.createSession({
      userId: user.id,
      token,
      expiresAt,
      ipAddress: ip,
      userAgent
    });

    AdminModel.logAction({
      userId: user.id,
      username: user.username,
      action: 'LOGIN_SUCCESS',
      details: 'Connexion réussie à l\'interface d\'administration',
      ipAddress: ip
    });

    // Émission du cookie HttpOnly
    AuthMiddleware.setSessionCookie(res, token);

    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({
      success: true,
      message: 'Connexion établie avec succès.',
      user: {
        id: user.id,
        username: user.username,
        fullName: user.full_name,
        role: user.role
      }
    }));
  },

  /**
   * Déconnexion sécurisée
   * POST /api/admin/logout
   */
  async logout(req, res) {
    const user = await AuthMiddleware.requireAuth(req, res);
    if (!user) return;

    if (req.sessionToken) {
      AdminModel.deleteSession(req.sessionToken);
    }

    AdminModel.logAction({
      userId: user.id,
      username: user.username,
      action: 'LOGOUT',
      details: 'Déconnexion manuelle',
      ipAddress: req.socket.remoteAddress || '127.0.0.1'
    });

    AuthMiddleware.clearSessionCookie(res);
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ success: true, message: 'Déconnexion réussie.' }));
  },

  /**
   * Profil de l'agent connecté
   * GET /api/admin/me
   */
  async me(req, res) {
    const user = await AuthMiddleware.requireAuth(req, res);
    if (!user) return;

    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ success: true, user }));
  },

  /**
   * Consultation de la liste des réclamations avec filtres
   * GET /api/admin/reclamations
   */
  async listReclamations(req, res, query) {
    const user = await AuthMiddleware.requireAuth(req, res);
    if (!user) return;

    const status = query.status || null;
    const category = query.category || null;
    const quartier = query.quartier || null;
    const dateFrom = query.dateFrom || null;
    const dateTo = query.dateTo || null;
    const limit = Math.min(parseInt(query.limit, 10) || 50, 100);
    const offset = parseInt(query.offset, 10) || 0;

    const list = AdminModel.listReclamationsForAdmin({
      status,
      category,
      quartier,
      dateFrom,
      dateTo,
      limit,
      offset
    });

    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({
      success: true,
      count: list.length,
      data: list
    }));
  },

  /**
   * Consultation du détail d'un signalement
   * GET /api/admin/reclamations/:idOrRef
   */
  async getReclamationDetail(req, res, idOrRef) {
    const user = await AuthMiddleware.requireAuth(req, res);
    if (!user) return;

    const item = AdminModel.getReclamationDetail(idOrRef);
    if (!item) {
      res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ success: false, message: 'Signalement introuvable.' }));
      return;
    }

    // Traçabilité d'audit obligatoire de la consultation
    AdminModel.logAction({
      userId: user.id,
      username: user.username,
      action: 'VIEW_DETAIL',
      targetType: 'reclamation',
      targetId: item.reference,
      details: `Consultation de la fiche ${item.reference}`,
      ipAddress: req.socket.remoteAddress || '127.0.0.1'
    });

    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({
      success: true,
      data: {
        id: item.id,
        formType: item.form_type,
        reference: item.reference,
        typeDemande: item.type_demande,
        quartier: item.quartier,
        adresseIncident: item.adresse_incident,
        description: item.description,
        nomCitoyen: item.nom_citoyen || '(Anonyme)',
        contactCitoyen: item.contact_citoyen || '(Non communiqué)',
        rgpdConsent: item.rgpd_consent === 1,
        status: item.status,
        createdAt: item.created_at,
        updatedAt: item.updated_at
      }
    }));
  },

  /**
   * Mise à jour du statut d'une réclamation
   * PATCH /api/admin/reclamations/:idOrRef/status
   */
  async updateStatus(req, res, idOrRef, body) {
    const user = await AuthMiddleware.requireAuth(req, res);
    if (!user) return;

    const { status, note } = body || {};
    const validStatuses = ['nouveau', 'recue', 'en_cours', 'traitee', 'classee', 'rejetee'];

    if (!status || !validStatuses.includes(status)) {
      res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({
        success: false,
        message: `Statut invalide. Statuts autorisés : ${validStatuses.join(', ')}`
      }));
      return;
    }

    // Contrôle de droits pour les statuts d'autorité
    if (['classee', 'rejetee'].includes(status) && user.role !== 'responsable_service') {
      res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({
        success: false,
        message: 'Seul un responsable de service peut classer ou rejeter une demande.'
      }));
      return;
    }

    const currentItem = AdminModel.getReclamationDetail(idOrRef);
    if (!currentItem) {
      res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ success: false, message: 'Signalement introuvable.' }));
      return;
    }

    const oldStatus = currentItem.status;
    const updated = AdminModel.updateReclamationStatus(idOrRef, status);

    // Traçabilité immuable dans l'audit log
    AdminModel.logAction({
      userId: user.id,
      username: user.username,
      action: 'UPDATE_STATUS',
      targetType: 'reclamation',
      targetId: updated.reference,
      details: JSON.stringify({
        oldStatus,
        newStatus: status,
        note: note || ''
      }),
      ipAddress: req.socket.remoteAddress || '127.0.0.1'
    });

    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({
      success: true,
      message: `Statut de ${updated.reference} mis à jour : [${updated.status}].`,
      data: updated
    }));
  },

  /**
   * Export sécurisé des données autorisées (filtré)
   * GET /api/admin/reclamations/export
   */
  async exportData(req, res, query) {
    // Réservé aux responsables de service
    const user = await AuthMiddleware.requireAuth(req, res, { requiredRole: 'responsable_service' });
    if (!user) return;

    const format = (query.format || 'csv').toLowerCase();
    const status = query.status || null;
    const category = query.category || null;
    const quartier = query.quartier || null;

    const records = AdminModel.exportAuthorizedData({ status, category, quartier });

    AdminModel.logAction({
      userId: user.id,
      username: user.username,
      action: 'EXPORT_DATA',
      targetType: 'export',
      details: `Export ${format.toUpperCase()} de ${records.length} enregistrements (filtres: statut=${status || 'tous'}, cat=${category || 'toutes'})`,
      ipAddress: req.socket.remoteAddress || '127.0.0.1'
    });

    const timestamp = new Date().toISOString().slice(0, 10);
    const filename = `tataouine_sud_export_${timestamp}.${format}`;

    if (format === 'json') {
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': `attachment; filename="${filename}"`
      });
      res.end(JSON.stringify(records, null, 2));
    } else {
      // Export CSV avec séparateur point-virgule adapté à Excel / LibreOffice
      const headers = ['Référence', 'Date Création', 'Catégorie', 'Quartier / Imada', 'Localisation', 'Statut', 'Description'];
      const fields = ['reference', 'created_at', 'type_demande', 'quartier', 'adresse_incident', 'status', 'description'];

      const csvLines = [headers.join(';')];
      records.forEach(r => {
        const row = fields.map(f => {
          const val = String(r[f] || '').replace(/"/g, '""').replace(/[\r\n]+/g, ' ');
          return `"${val}"`;
        });
        csvLines.push(row.join(';'));
      });

      res.writeHead(200, {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${filename}"`
      });
      // BOM UTF-8 pour ouverture correcte dans Excel
      res.end('\uFEFF' + csvLines.join('\n'));
    }
  },

  /**
   * Consultation du journal d'audit
   * GET /api/admin/audit-logs
   */
  async getAuditLogs(req, res, query) {
    const user = await AuthMiddleware.requireAuth(req, res, { requiredRole: 'responsable_service' });
    if (!user) return;

    const limit = Math.min(parseInt(query.limit, 10) || 50, 100);
    const offset = parseInt(query.offset, 10) || 0;
    const action = query.action || null;

    const logs = AdminModel.getAuditLogs({ limit, offset, action });

    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({
      success: true,
      count: logs.length,
      data: logs
    }));
  }
};

module.exports = AdminController;
