/**
 * Service Cryptographique et Authentification
 * Commune de Tataouine Sud
 * Utilise scrypt et timingSafeEqual pour une sécurité maximale sans dépendance externe
 */

const crypto = require('node:crypto');

const AuthService = {
  /**
   * Hache un mot de passe avec l'algorithme scrypt et un sel cryptographique aléatoire
   * @param {string} password - Mot de passe en clair
   * @returns {{ salt: string, hash: string }}
   */
  hashPassword(password) {
    if (!password || typeof password !== 'string' || password.length < 8) {
      throw new Error('Le mot de passe doit comporter au moins 8 caractères.');
    }
    // Sel cryptographique de 16 octets (32 caractères hex)
    const salt = crypto.randomBytes(16).toString('hex');
    // Dérivation de clé scrypt (coût N=16384, r=8, p=1 par défaut dans Node.js)
    const hash = crypto.scryptSync(password, salt, 64).toString('hex');
    return { salt, hash };
  },

  /**
   * Vérifie un mot de passe contre son sel et son hash stocké en temps constant
   * @param {string} password - Mot de passe fourni lors de la connexion
   * @param {string} salt - Sel stocké en base
   * @param {string} storedHash - Hash scrypt stocké en base
   * @returns {boolean}
   */
  verifyPassword(password, salt, storedHash) {
    if (!password || !salt || !storedHash) return false;
    try {
      const derivedHash = crypto.scryptSync(password, salt, 64).toString('hex');
      const storedBuffer = Buffer.from(storedHash, 'hex');
      const derivedBuffer = Buffer.from(derivedHash, 'hex');

      if (storedBuffer.length !== derivedBuffer.length) {
        return false;
      }
      // Comparaison en temps constant pour contrer les attaques temporelles (timing attacks)
      return crypto.timingSafeEqual(storedBuffer, derivedBuffer);
    } catch (e) {
      return false;
    }
  },

  /**
   * Génère un jeton de session opaque et imprédictible (32 octets aléatoires = 64 caractères hex)
   * @returns {string}
   */
  generateSessionToken() {
    return crypto.randomBytes(32).toString('hex');
  },

  /**
   * Calcule la date d'expiration d'une session (4 heures d'inactivité)
   * @param {number} hours
   * @returns {string} ISO UTC
   */
  getSessionExpiration(hours = 4) {
    const expires = new Date(Date.now() + hours * 60 * 60 * 1000);
    return expires.toISOString();
  }
};

module.exports = AuthService;
