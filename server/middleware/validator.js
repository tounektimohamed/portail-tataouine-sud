/**
 * Validation et assainissement strict des soumissions
 * Commune de Tataouine Sud
 */

const ALLOWED_FIELDS = new Set([
  'typeDemande',
  'quartier',
  'adresseIncident',
  'description',
  'nomCitoyen',
  'contactCitoyen',
  'rgpdConsent'
]);

const ALLOWED_TYPES = new Set([
  'voirie',
  'eclairage',
  'proprete',
  'espaces-verts',
  'suggestion',
  'autre'
]);

const ALLOWED_QUARTIERS = new Set([
  'ville-sud',
  'el-ghorghar',
  'maztouria',
  'rogba',
  'bir-lahmar-sud'
]);

function sanitizeString(str) {
  if (typeof str !== 'string') return '';
  // Supprimer les caractères de contrôle nuls et normaliser les espaces
  return str.replace(/\0/g, '').trim();
}

function validateReclamation(body) {
  const errors = {};

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return {
      isValid: false,
      errors: { body: 'Corps de requête invalide ou manquant.' },
      sanitized: null
    };
  }

  // 1. Rejeter les champs inattendus
  const incomingKeys = Object.keys(body);
  const unexpectedKeys = incomingKeys.filter(key => !ALLOWED_FIELDS.has(key));
  if (unexpectedKeys.length > 0) {
    return {
      isValid: false,
      errors: {
        champsInattendus: `Les champs suivants ne sont pas autorisés : ${unexpectedKeys.join(', ')}`
      },
      sanitized: null
    };
  }

  // 2. Assainissement
  const sanitized = {
    typeDemande: sanitizeString(body.typeDemande),
    quartier: sanitizeString(body.quartier),
    adresseIncident: sanitizeString(body.adresseIncident),
    description: sanitizeString(body.description),
    nomCitoyen: sanitizeString(body.nomCitoyen),
    contactCitoyen: sanitizeString(body.contactCitoyen),
    rgpdConsent: body.rgpdConsent === true || body.rgpdConsent === 1 || body.rgpdConsent === 'true' || body.rgpdConsent === '1'
  };

  // 3. Validation de typeDemande
  if (!sanitized.typeDemande) {
    errors.typeDemande = 'Veuillez sélectionner le type de demande ou signalement.';
  } else if (!ALLOWED_TYPES.has(sanitized.typeDemande)) {
    errors.typeDemande = 'Type de demande non reconnu.';
  }

  // 4. Validation de quartier
  if (!sanitized.quartier) {
    errors.quartier = "Veuillez sélectionner l'arrondissement ou imada concerné(e).";
  } else if (!ALLOWED_QUARTIERS.has(sanitized.quartier)) {
    errors.quartier = 'Secteur communal non reconnu.';
  }

  // 5. Validation de la description
  if (!sanitized.description || sanitized.description.length < 10) {
    errors.description = 'La description détaillée doit comporter au moins 10 caractères.';
  } else if (sanitized.description.length > 2000) {
    errors.description = 'La description ne doit pas dépasser 2000 caractères.';
  }

  // 6. Validation des champs facultatifs
  if (sanitized.adresseIncident && sanitized.adresseIncident.length > 255) {
    errors.adresseIncident = "L'adresse ou point de repère ne doit pas dépasser 255 caractères.";
  }

  if (sanitized.nomCitoyen && sanitized.nomCitoyen.length > 100) {
    errors.nomCitoyen = 'Le nom ne doit pas dépasser 100 caractères.';
  }

  if (sanitized.contactCitoyen && sanitized.contactCitoyen.length > 150) {
    errors.contactCitoyen = 'Le contact de suivi ne doit pas dépasser 150 caractères.';
  }

  // 7. Validation du consentement RGPD / Loi 2004-63
  if (!sanitized.rgpdConsent) {
    errors.rgpdConsent = 'Le consentement au traitement des données administratives est obligatoire.';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    sanitized
  };
}

// ========================================================================
// VALIDATION ESPACE CITOYEN
// ========================================================================

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_RE = /^\+?[0-9\s.-]{6,20}$/;

const PASSWORD_RULES = {
  minLength: 8,
  maxLength: 128,
  requireUpper: true,
  requireLower: true,
  requireDigit: true
};

function validatePasswordStrength(password) {
  if (typeof password !== 'string') return false;
  if (password.length < PASSWORD_RULES.minLength || password.length > PASSWORD_RULES.maxLength) return false;
  if (PASSWORD_RULES.requireUpper && !/[A-Z]/.test(password)) return false;
  if (PASSWORD_RULES.requireLower && !/[a-z]/.test(password)) return false;
  if (PASSWORD_RULES.requireDigit && !/[0-9]/.test(password)) return false;
  // Rejeter les mots de passe manifestement faibles (correspondance exacte uniquement)
  const common = ['password', 'motdepasse', '12345678', 'qwerty', 'azerty', 'admin', '123456789', 'motdepasse123'];
  if (common.includes(password.toLowerCase())) return false;
  return true;
}

const REGISTRATION_FIELDS = new Set([
  'first_name',
  'last_name',
  'email',
  'phone',
  'password',
  'password_confirm',
  'preferred_language',
  'accept_terms',
  'rgpd_consent'
]);

function validateRegistration(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { isValid: false, errors: { body: 'Corps de requête invalide ou manquant.' }, sanitized: null };
  }

  const errors = {};

  // Rejeter les champs inattendus
  const unexpectedKeys = Object.keys(body).filter(key => !REGISTRATION_FIELDS.has(key));
  if (unexpectedKeys.length > 0) {
    return {
      isValid: false,
      errors: { champsInattendus: `Les champs suivants ne sont pas autorisés : ${unexpectedKeys.join(', ')}` },
      sanitized: null
    };
  }

  const first_name = sanitizeString(body.first_name);
  const last_name = sanitizeString(body.last_name);
  const email = sanitizeString(body.email).toLowerCase();
  const phone = sanitizeString(body.phone);
  const password = typeof body.password === 'string' ? body.password : '';
  const password_confirm = typeof body.password_confirm === 'string' ? body.password_confirm : '';
  const preferred_language = body.preferred_language === 'ar' ? 'ar' : 'fr';

  if (!first_name || first_name.length < 2 || first_name.length > 50) {
    errors.first_name = 'Le prénom doit comporter entre 2 et 50 caractères.';
  }
  if (!last_name || last_name.length < 2 || last_name.length > 50) {
    errors.last_name = 'Le nom doit comporter entre 2 et 50 caractères.';
  }
  if (!EMAIL_RE.test(email) || email.length > 254) {
    errors.email = 'Adresse électronique invalide.';
  }
  if (phone && !PHONE_RE.test(phone)) {
    errors.phone = 'Numéro de téléphone invalide.';
  }
  if (!validatePasswordStrength(password)) {
    errors.password = 'Le mot de passe doit comporter au moins 8 caractères dont une majuscule, une minuscule et un chiffre.';
  }
  if (password !== password_confirm) {
    errors.password_confirm = 'Les deux mots de passe ne correspondent pas.';
  }
  if (!body.accept_terms) {
    errors.accept_terms = 'L\'acceptation des conditions est obligatoire pour créer un compte.';
  }
  if (!body.rgpd_consent) {
    errors.rgpd_consent = 'Le consentement au traitement des données (Loi n° 2004-63) est obligatoire.';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    sanitized: {
      first_name, last_name, email,
      phone: phone || null,
      password,
      preferred_language
    }
  };
}

function validateLogin(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { isValid: false, errors: {}, sanitized: null };
  }
  const identifier = sanitizeString(body.identifier).toLowerCase();
  const password = typeof body.password === 'string' ? body.password : '';
  if (!identifier || !password) {
    return { isValid: false, errors: {}, sanitized: null };
  }
  return { isValid: true, errors: {}, sanitized: { identifier, password } };
}

const PROFILE_FIELDS = new Set(['first_name', 'last_name', 'phone', 'preferred_language']);

function validateProfileUpdate(body) {
  const errors = {};
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { isValid: false, errors: { body: 'Corps de requête invalide.' }, sanitized: null };
  }
  const unexpectedKeys = Object.keys(body).filter(key => !PROFILE_FIELDS.has(key));
  if (unexpectedKeys.length > 0) {
    return { isValid: false, errors: { champsInattendus: `Les champs suivants ne sont pas autorisés : ${unexpectedKeys.join(', ')}` }, sanitized: null };
  }

  const first_name = sanitizeString(body.first_name);
  const last_name = sanitizeString(body.last_name);
  const phone = sanitizeString(body.phone);
  const preferred_language = body.preferred_language === 'ar' ? 'ar' : 'fr';

  if (!first_name || first_name.length < 2 || first_name.length > 50) errors.first_name = 'Prénom invalide.';
  if (!last_name || last_name.length < 2 || last_name.length > 50) errors.last_name = 'Nom invalide.';
  if (phone && !PHONE_RE.test(phone)) errors.phone = 'Numéro de téléphone invalide.';

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    sanitized: { first_name, last_name, phone: phone || null, preferred_language }
  };
}

function validatePasswordChange(body) {
  const errors = {};
  if (!body || typeof body !== 'object') {
    return { isValid: false, errors: { body: 'Corps de requête invalide.' }, sanitized: null };
  }
  const oldPassword = typeof body.oldPassword === 'string' ? body.oldPassword : '';
  const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';
  const confirmPassword = typeof body.confirmPassword === 'string' ? body.confirmPassword : '';

  if (!oldPassword) errors.oldPassword = 'Le mot de passe actuel est requis.';
  if (!validatePasswordStrength(newPassword)) errors.newPassword = 'Le mot de passe doit comporter au moins 8 caractères dont une majuscule, une minuscule et un chiffre.';
  if (newPassword !== confirmPassword) errors.confirmPassword = 'Les deux mots de passe ne correspondent pas.';
  if (oldPassword && newPassword && oldPassword === newPassword) errors.newPassword = 'Le nouveau mot de passe doit être différent de l\'ancien.';

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    sanitized: { oldPassword, newPassword }
  };
}

module.exports = {
  validateReclamation,
  validateRegistration,
  validateLogin,
  validateProfileUpdate,
  validatePasswordChange,
  ALLOWED_TYPES,
  ALLOWED_QUARTIERS,
  PASSWORD_RULES
};
