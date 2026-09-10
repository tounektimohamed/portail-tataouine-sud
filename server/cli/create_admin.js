/**
 * Outil CLI de création de comptes d'administration municipale
 * Commune de Tataouine Sud
 * Usage :
 *   node server/cli/create_admin.js --username <user> --password <pwd> --name <Nom> --role <agent_municipal|responsable_service>
 */

const AdminModel = require('../models/admin.model');
const { closeDatabase } = require('../models/db');

function parseArgs(args) {
  const options = {};
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg.startsWith('--')) {
      const key = arg.slice(2);
      const next = args[i + 1];
      if (next && !next.startsWith('--')) {
        options[key] = next;
        i++;
      } else {
        options[key] = true;
      }
    }
  }
  return options;
}

function run() {
  const options = parseArgs(process.argv.slice(2));

  if (!options.username || !options.password || !options.name) {
    console.log(`
========================================================================
CRÉATION DE COMPTE ADMINISTRATEUR - COMMUNE DE TATAOUINE SUD
========================================================================
Usage :
  node server/cli/create_admin.js --username <identifiant> --password <mot_de_passe> --name "<Nom Complet>" [--role agent_municipal|responsable_service]

Exemples :
  node server/cli/create_admin.js --username chef_service --password MotDePasseSecurise2026! --name "Responsable Technique" --role responsable_service
  node server/cli/create_admin.js --username agent_voirie --password MotDePasseSecurise2026! --name "Agent Municipal" --role agent_municipal
========================================================================
`);
    console.log(`Comptes administrateurs existants en base : ${AdminModel.countAdmins()}`);
    closeDatabase();
    process.exit(0);
  }

  const role = options.role === 'responsable_service' ? 'responsable_service' : 'agent_municipal';

  try {
    const existing = AdminModel.findAdminByUsername(options.username);
    if (existing) {
      console.error(`[ERREUR] Le nom d'utilisateur "${options.username}" existe déjà en base.`);
      process.exit(1);
    }

    const created = AdminModel.createAdminUser({
      username: options.username,
      password: options.password,
      fullName: options.name,
      role
    });

    AdminModel.logAction({
      action: 'USER_CREATED',
      targetType: 'user',
      targetId: created.id,
      details: `Création du compte ${created.username} (rôle: ${created.role})`
    });

    console.log('\n========================================================================');
    console.log('COMPTE D\'ADMINISTRATION CRÉÉ AVEC SUCCÈS');
    console.log('========================================================================');
    console.log(`Identifiant : ${created.username}`);
    console.log(`Nom complet : ${created.fullName}`);
    console.log(`Rôle        : [ ${created.role} ]`);
    console.log(`Sécurité    : Mot de passe haché par scrypt + sel 16 octets`);
    console.log('========================================================================\n');
  } catch (error) {
    console.error('[ERREUR] Échec de la création du compte :', error.message);
    process.exit(1);
  } finally {
    closeDatabase();
  }
}

if (require.main === module) {
  run();
}
