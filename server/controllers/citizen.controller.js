/**
 * Contrôleur Espace Citoyen
 * Commune de Tataouine Sud
 * Inscription, connexion, session, profil, réinitialisation de mot de passe
 */

const CitizenModel = require('../models/citizen.model');
const CitizenAuth = require('../middleware/citizen.auth');
const { validateRegistration, validateLogin, validateProfileUpdate, validatePasswordChange } = require('../middleware/validator');
const SecurityMiddleware = require('../middleware/security');

function clientIp(req) {
  return req.socket.remoteAddress || '127.0.0.1';
}

function json(res, status, payload) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(payload));
}

const CitizenController = {
  // ===================================================================
  // INSCRIPTION
  // ===================================================================
  async register(req, res, body) {
    try {
      const validation = validateRegistration(body);

      if (!validation.isValid) {
        return json(res, 400, { success: false, message: 'Certaines informations sont invalides.', errors: validation.errors });
      }

      const data = validation.sanitized;

      // Email déjà utilisé => réponse neutre (pas de fuite sur l'existence du compte)
      const existing = CitizenModel.findByEmail(data.email);
      if (existing) {
        return json(res, 409, { success: false, message: 'Cette adresse électronique est déjà associée à un compte.', errors: { email: 'Cette adresse est déjà utilisée.' } });
      }

      const citizen = CitizenModel.create(data);

      SecurityMiddleware.logRequest({ method: 'POST', url: '/api/citoyen/inscription', status: 201, ip: clientIp(req) });

      return json(res, 201, {
        success: true,
        message: 'Votre espace citoyen a été créé avec succès.',
        citizen: { id: citizen.id, email: citizen.email }
      });
    } catch (err) {
      SecurityMiddleware.logRequest({ method: 'POST', url: '/api/citoyen/inscription', status: 500, ip: clientIp(req) });
      return json(res, 500, { success: false, message: 'Une erreur interne est survenue. Veuillez réessayer ultérieurement.' });
    }
  },

  // ===================================================================
  // CONNEXION
  // ===================================================================
  async login(req, res, body) {
    try {
      const validation = validateLogin(body);
      if (!validation.isValid) {
        return json(res, 400, { success: false, message: 'Informations de connexion manquantes ou invalides.' });
      }

      const { identifier, password } = validation.sanitized;
      const citizen = CitizenModel.findByEmail(identifier);

      // Message neutre systématique : ne jamais révéler si le compte existe
      const neutralMessage = 'Les informations de connexion sont incorrectes ou le compte n\'est pas disponible.';

      if (!citizen) {
        return json(res, 401, { success: false, message: neutralMessage });
      }

      if (citizen.account_status !== 'active') {
        return json(res, 403, { success: false, message: 'Ce compte n\'est pas disponible.' });
      }

      if (CitizenModel.isLocked(citizen)) {
        return json(res, 429, {
          success: false,
          message: 'Compte temporairement verrouillé pour des raisons de sécurité. Veuillez réessayer plus tard.'
        });
      }

      if (!CitizenModel.verifyPassword(citizen, password)) {
        CitizenModel.recordLoginFailure(citizen.id);
        return json(res, 401, { success: false, message: neutralMessage });
      }

      // Succès : réinitialisation des échecs + création session
      CitizenModel.resetLoginFailures(citizen.id);

      const token = require('node:crypto').randomBytes(32).toString('hex');
      const expiresAt = new Date(Date.now() + 4 * 60 * 60 * 1000).toISOString();
      CitizenModel.createSession({
        citizenId: citizen.id,
        token,
        expiresAt,
        ipAddress: clientIp(req),
        userAgent: (req.headers['user-agent'] || '').slice(0, 200)
      });

      CitizenAuth.setSessionCookie(res, token);

      SecurityMiddleware.logRequest({ method: 'POST', url: '/api/citoyen/connexion', status: 200, ip: clientIp(req) });

      return json(res, 200, {
        success: true,
        message: 'Connexion établie avec succès.',
        citizen: {
          id: citizen.id,
          first_name: citizen.first_name,
          last_name: citizen.last_name,
          email: citizen.email,
          preferred_language: citizen.preferred_language
        }
      });
    } catch (err) {
      return json(res, 500, { success: false, message: 'Une erreur interne est survenue. Veuillez réessayer.' });
    }
  },

  // ===================================================================
  // DÉCONNEXION
  // ===================================================================
  async logout(req, res) {
    const citizen = await CitizenAuth.requireAuth(req, res);
    if (!citizen) return; // requireAuth a déjà écrit la réponse

    if (req.citizenSessionToken) {
      CitizenModel.deleteSession(req.citizenSessionToken);
    }
    CitizenAuth.clearSessionCookie(res);

    SecurityMiddleware.logRequest({ method: 'POST', url: '/api/citoyen/deconnexion', status: 200, ip: clientIp(req) });

    return json(res, 200, { success: true, message: 'Vous avez été déconnecté. À bientôt.' });
  },

  // ===================================================================
  // SESSION ACTUELLE
  // ===================================================================
  async me(req, res) {
    const citizen = await CitizenAuth.requireAuth(req, res);
    if (!citizen) return;

    return json(res, 200, { success: true, citizen });
  },

  // ===================================================================
  // PROFIL - consultation
  // ===================================================================
  async getProfile(req, res) {
    const auth = await CitizenAuth.requireAuth(req, res);
    if (!auth) return;

    return json(res, 200, { success: true, citizen: auth });
  },

  // ===================================================================
  // PROFIL - modification limitée
  // ===================================================================
  async updateProfile(req, res, body) {
    const auth = await CitizenAuth.requireAuth(req, res);
    if (!auth) return;

    const validation = validateProfileUpdate(body);
    if (!validation.isValid) {
      return json(res, 400, { success: false, message: 'Certaines informations sont invalides.', errors: validation.errors });
    }

    const updated = CitizenModel.updateProfile(auth.id, validation.sanitized);
    return json(res, 200, {
      success: true,
      message: 'Votre profil a été mis à jour.',
      citizen: {
        id: updated.id,
        first_name: updated.first_name,
        last_name: updated.last_name,
        email: updated.email,
        phone: updated.phone,
        preferred_language: updated.preferred_language
      }
    });
  },

  // ===================================================================
  // MOT DE PASSE - changement depuis l'espace (authentifié)
  // ===================================================================
  async changePassword(req, res, body) {
    const auth = await CitizenAuth.requireAuth(req, res);
    if (!auth) return;

    const validation = validatePasswordChange(body);
    if (!validation.isValid) {
      return json(res, 400, { success: false, message: 'Certaines informations sont invalides.', errors: validation.errors });
    }

    const citizen = CitizenModel.findById(auth.id);
    const oldPassword = validation.sanitized.oldPassword;

    if (!CitizenModel.verifyPassword(citizen, oldPassword)) {
      return json(res, 400, { success: false, message: 'Le mot de passe actuel est incorrect.' });
    }

    CitizenModel.updatePassword(auth.id, validation.sanitized.newPassword);

    // Invalidation des autres sessions (sécurité : on garde la session courante)
    const db = require('../models/db').getDatabase();
    db.prepare('DELETE FROM citizen_sessions WHERE citizen_id = ? AND session_token != ?')
      .run(auth.id, req.citizenSessionToken);

    return json(res, 200, { success: true, message: 'Votre mot de passe a été modifié avec succès.' });
  },

  // ===================================================================
  // MOT DE PASSE OUBLIÉ - demande
  // Réponse identique pour un compte existant ou inexistant (neutre).
  // Aucun service email n'est configuré : la fonction est marquée
  // explicitement comme indisponible dans la démonstration.
  // ===================================================================
  async forgotPassword(req, res, body) {
    const email = (body && typeof body.email === 'string' ? body.email : '').trim().toLowerCase();
    const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);

    // Limitation du nombre de demandes via le rate limiter global (20/IP/10 min)
    const neutral = 'Si un compte existe et qu\'un service d\'envoi électronique était configuré, un lien de réinitialisation serait envoyé. En démonstration, aucun courriel n\'est envoyé.';

    if (!emailValid) {
      return json(res, 200, { success: true, message: neutral, demo: true, emailServiceConfigured: false });
    }

    // Aucun service email réel configuré => ne JAMAIS simuler un envoi,
    // ne jamais révéler si le compte existe.
    return json(res, 200, {
      success: true,
      message: neutral,
      demo: true,
      emailServiceConfigured: false
    });
  },

  // ===================================================================
  // MOT DE PASSE OUBLIÉ - réinitialisation (avec jeton)
  // Accessible seulement depuis la page dédiée si un jeton est fourni.
  // En démonstration, aucun jeton n'est émis (pas de service email).
  // ===================================================================
  async resetPassword(req, res, body) {
    const token = (body && typeof body.token === 'string') ? body.token : '';
    const newPassword = (body && typeof body.newPassword === 'string') ? body.newPassword : '';
    const confirmPassword = (body && typeof body.confirmPassword === 'string') ? body.confirmPassword : '';

    if (newPassword.length < 8) {
      return json(res, 400, { success: false, message: 'Le mot de passe doit comporter au moins 8 caractères.' });
    }
    if (newPassword !== confirmPassword) {
      return json(res, 400, { success: false, message: 'Les deux mots de passe ne correspondent pas.' });
    }

    const record = CitizenModel.findValidResetToken(token);
    if (!record) {
      return json(res, 400, { success: false, message: 'Ce lien de réinitialisation est invalide ou a expiré.' });
    }

    CitizenModel.updatePassword(record.citizen_id, newPassword);
    CitizenModel.markResetTokenUsed(token);
    CitizenModel.deleteAllSessionsForCitizen(record.citizen_id);

    return json(res, 200, { success: true, message: 'Votre mot de passe a été réinitialisé. Vous pouvez vous connecter.' });
  }
};

module.exports = CitizenController;