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

module.exports = { validateReclamation, ALLOWED_TYPES, ALLOWED_QUARTIERS };
