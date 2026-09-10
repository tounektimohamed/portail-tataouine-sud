/**
 * Configuration du serveur backend
 * Commune de Tataouine Sud
 */

const fs = require('node:fs');
const path = require('node:path');

const ROOT_DIR = path.resolve(__dirname, '..');
const CONFIG_FILE = path.join(ROOT_DIR, 'config', 'config.json');

const defaultConfig = {
  port: process.env.PORT ? parseInt(process.env.PORT, 10) : 3000,
  host: process.env.HOST || '127.0.0.1',
  env: process.env.NODE_ENV || 'development',
  dbPath: process.env.TATAOUINE_DB_PATH || path.join(ROOT_DIR, 'database', 'tataouine_sud.db'),
  publicDir: path.join(ROOT_DIR, '09_code_source'),
  rateLimitWindowMs: process.env.RATE_LIMIT_WINDOW_MS ? parseInt(process.env.RATE_LIMIT_WINDOW_MS, 10) : 10 * 60 * 1000, // 10 minutes
  rateLimitMaxRequests: process.env.RATE_LIMIT_MAX_REQUESTS ? parseInt(process.env.RATE_LIMIT_MAX_REQUESTS, 10) : 60, // 60 requêtes max / IP / fenêtre (visiteurs)
  rateLimitMaxRequestsCitizen: process.env.RATE_LIMIT_MAX_CITIZEN ? parseInt(process.env.RATE_LIMIT_MAX_CITIZEN, 10) : 300, // 300 requêtes max / IP / fenêtre (citoyens connectés)
  maxBodySizeBytes: 100 * 1024,      // 100 Ko
  logFile: process.env.TATAOUINE_LOG_FILE || path.join(ROOT_DIR, 'logs', 'server.log')
};

let customConfig = {};
if (fs.existsSync(CONFIG_FILE)) {
  try {
    const raw = fs.readFileSync(CONFIG_FILE, 'utf8');
    customConfig = JSON.parse(raw);
  } catch (err) {
    console.warn('[CONFIG] Avertissement : Impossible de lire config.json, utilisation des valeurs par défaut.');
  }
}

const config = {
  ...defaultConfig,
  ...(customConfig.server || {}),
  ...(customConfig.database ? { dbPath: path.join(ROOT_DIR, customConfig.database.filename) } : {}),
  ...(customConfig.security || {}),
  rootDir: ROOT_DIR
};

module.exports = config;
