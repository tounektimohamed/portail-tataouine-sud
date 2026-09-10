/**
 * Middleware d'Authentification Citoyen (Espace personnel)
 * Commune de Tataouine Sud
 * Cookies de session HttpOnly, SameSite=Strict - jamais de jeton en localStorage
 */

const CitizenModel = require('../models/citizen.model');

const SESSION_COOKIE = 'citizen_session';
const SESSION_DURATION_MS = 4 * 60 * 60 * 1000; // 4 heures

function parseCookies(cookieHeader) {
  const list = {};
  if (!cookieHeader) return list;
  cookieHeader.split(';').forEach(cookie => {
    let [name, ...rest] = cookie.split('=');
    name = name.trim();
    if (!name) return;
    const value = rest.join('=').trim();
    list[name] = decodeURIComponent(value);
  });
  return list;
}

const CitizenAuth = {
  setSessionCookie(res, token) {
    const isSecure = process.env.NODE_ENV === 'production';
    const secureFlag = isSecure ? '; Secure' : '';
    res.setHeader('Set-Cookie',
      `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${Math.floor(SESSION_DURATION_MS / 1000)}${secureFlag}`);
  },

  clearSessionCookie(res) {
    res.setHeader('Set-Cookie',
      `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0`);
  },

  /**
   * Protège une route : requiert une session valide.
   * En cas de page (isPage) => redirection, sinon 401 JSON.
   */
  async requireAuth(req, res, options = { isPage: false }) {
    const cookies = parseCookies(req.headers.cookie);
    const token = cookies[SESSION_COOKIE];

    if (!token) {
      if (options.isPage) {
        res.writeHead(302, { 'Location': '/connexion?redirectTo=' + encodeURIComponent(req.url) });
        res.end();
        return null;
      }
      res.writeHead(401, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ success: false, message: 'Authentification requise pour accéder à cette ressource.' }));
      return null;
    }

    const session = CitizenModel.findValidSession(token);
    if (!session) {
      CitizenAuth.clearSessionCookie(res);
      if (options.isPage) {
        res.writeHead(302, { 'Location': '/connexion?expired=1&redirectTo=' + encodeURIComponent(req.url) });
        res.end();
        return null;
      }
      res.writeHead(401, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ success: false, message: 'Session invalide ou expirée. Veuillez vous reconnecter.' }));
      return null;
    }

    req.citizen = {
      id: session.citizen_id,
      first_name: session.first_name,
      last_name: session.last_name,
      email: session.email,
      preferred_language: session.preferred_language
    };
    req.citizenSessionToken = token;

    return req.citizen;
  }
};

module.exports = CitizenAuth;