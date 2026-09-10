/**
 * Outil CLI d'Administration Locale Sécurisée
 * Commune de Tataouine Sud
 *
 * Réservé exclusivement aux agents et administrateurs locaux autorisés.
 * Ne pas exposer sur le web.
 *
 * Commandes :
 *   node server/cli/admin.js list [--status <statut>] [--category <type>] [--archived]
 *   node server/cli/admin.js view <reference_ou_id>
 *   node server/cli/admin.js status <reference_ou_id> <nouveau_statut>
 *   node server/cli/admin.js archive <reference_ou_id>
 *   node server/cli/admin.js stats
 *   node server/cli/admin.js export [--format json|csv] [--output <fichier>]
 *   node server/cli/admin.js purge-test [--confirm]
 */

const fs = require('node:fs');
const path = require('node:path');
const ReclamationModel = require('../models/reclamation.model');
const { closeDatabase } = require('../models/db');

function printHelp() {
  console.log(`
========================================================================
ADMINISTRATION LOCALE DES SIGNALEMENTS - COMMUNE DE TATAOUINE SUD
========================================================================
Outil d'exploitation locale sécurisé (démonstration et instruction).
Note : Ce mécanisme local devra être intégré à un SSO/IAM avant production.

Commandes disponibles :
  list                           Lister les signalements enregistrés
    --status <nouveau|en_cours|traite|rejete>  Filtrer par statut
    --category <voirie|eclairage|...>          Filtrer par catégorie
    --archived                                 Lister les signalements archivés
  
  view <ref_ou_id>               Afficher le détail complet d'une demande
  
  status <ref_ou_id> <statut>    Modifier le statut administratif
                                 (nouveau, en_cours, traite, classe, rejete)
  
  archive <ref_ou_id>            Archiver logiquement une demande
  
  stats                          Afficher les statistiques globales
  
  export                         Exporter les données pour archivage
    --format <json|csv>          Format d'export (défaut : json)
    --output <chemin_fichier>    Fichier de sortie
  
  purge-test --confirm           Purger les données de test fictives
========================================================================
`);
}

function parseArgs(args) {
  const parsed = { command: args[0], options: {}, params: [] };
  for (let i = 1; i < args.length; i++) {
    const arg = args[i];
    if (arg.startsWith('--')) {
      const key = arg.slice(2);
      const next = args[i + 1];
      if (next && !next.startsWith('--')) {
        parsed.options[key] = next;
        i++;
      } else {
        parsed.options[key] = true;
      }
    } else {
      parsed.params.push(arg);
    }
  }
  return parsed;
}

function run() {
  const { command, options, params } = parseArgs(process.argv.slice(2));

  try {
    switch (command) {
      case 'list': {
        const isArchived = Boolean(options.archived);
        const list = ReclamationModel.list({
          status: options.status,
          category: options.category,
          isArchived: isArchived ? 1 : 0,
          limit: 100
        });

        console.log(`\n--- LISTE DES SIGNALEMENTS (${list.length} enregistrement(s)) ---`);
        if (list.length === 0) {
          console.log('Aucun enregistrement correspondant.');
        } else {
          console.table(list.map(r => ({
            Reference: r.reference,
            Date: r.created_at.slice(0, 16).replace('T', ' '),
            Categorie: r.type_demande,
            Quartier: r.quartier,
            Statut: r.status,
            Citoyen: r.nom_citoyen || '(Anonyme)'
          })));
        }
        break;
      }

      case 'view': {
        const refOrId = params[0];
        if (!refOrId) {
          console.error('[ERREUR] Veuillez spécifier une référence ou un ID : node admin.js view <ref>');
          process.exit(1);
        }
        const record = ReclamationModel.findByReference(refOrId) || ReclamationModel.findById(refOrId);
        if (!record) {
          console.error(`[ERREUR] Aucun enregistrement trouvé pour : ${refOrId}`);
          process.exit(1);
        }
        console.log(`\n========================================================================`);
        console.log(`DÉTAIL DE LA DEMANDE : ${record.reference}`);
        console.log(`========================================================================`);
        console.log(`ID Interne       : ${record.id}`);
        console.log(`Date création    : ${record.created_at}`);
        console.log(`Dernière màj     : ${record.updated_at}`);
        console.log(`Statut actuel    : [ ${record.status.toUpperCase()} ]`);
        console.log(`Archivé          : ${record.is_archived ? 'OUI (' + record.archived_at + ')' : 'NON'}`);
        console.log(`Catégorie        : ${record.type_demande}`);
        console.log(`Arrondissement   : ${record.quartier}`);
        console.log(`Localisation     : ${record.adresse_incident || '(Non précisée)'}`);
        console.log(`Nom citoyen      : ${record.nom_citoyen || '(Anonyme)'}`);
        console.log(`Contact citoyen  : ${record.contact_citoyen || '(Aucun)'}`);
        console.log(`Consentement Loi : ${record.rgpd_consent ? 'Accepté (Loi n° 2004-63)' : 'Non'}`);
        console.log(`------------------------------------------------------------------------`);
        console.log(`Description citoyenne :`);
        console.log(record.description);
        console.log(`========================================================================\n`);
        break;
      }

      case 'status': {
        const refOrId = params[0];
        const newStatus = params[1];
        const validStatuses = ['nouveau', 'en_cours', 'traite', 'classe', 'rejete'];
        if (!refOrId || !newStatus) {
          console.error('[ERREUR] Usage : node admin.js status <ref> <nouveau_statut>');
          process.exit(1);
        }
        if (!validStatuses.includes(newStatus)) {
          console.error(`[ERREUR] Statut invalide. Statuts valides : ${validStatuses.join(', ')}`);
          process.exit(1);
        }
        const updated = ReclamationModel.updateStatus(refOrId, newStatus);
        if (!updated) {
          console.error(`[ERREUR] Enregistrement non trouvé pour : ${refOrId}`);
          process.exit(1);
        }
        console.log(`[SUCCÈS] Statut de ${updated.reference} mis à jour : [${updated.status}]`);
        break;
      }

      case 'archive': {
        const refOrId = params[0];
        if (!refOrId) {
          console.error('[ERREUR] Usage : node admin.js archive <ref>');
          process.exit(1);
        }
        const archived = ReclamationModel.archive(refOrId);
        if (!archived) {
          console.error(`[ERREUR] Enregistrement non trouvé pour : ${refOrId}`);
          process.exit(1);
        }
        console.log(`[SUCCÈS] Demande ${archived.reference} archivée avec succès.`);
        break;
      }

      case 'stats': {
        const stats = ReclamationModel.getStats();
        console.log('\n--- STATISTIQUES DES SIGNALEMENTS ---');
        console.log(`Total enregistrements : ${stats.total}`);
        console.log(`Signalements actifs   : ${stats.active}`);
        console.log(`Signalements archivés : ${stats.archived}`);
        console.log('\nRépartition par statut :');
        console.table(stats.byStatus);
        console.log('\nRépartition par catégorie :');
        console.table(stats.byCategory);
        break;
      }

      case 'export': {
        const format = (options.format || 'json').toLowerCase();
        const list = ReclamationModel.list({ limit: 10000 });
        const defaultFile = path.resolve(__dirname, `../../database/backups/export_${Date.now()}.${format}`);
        const targetFile = options.output ? path.resolve(options.output) : defaultFile;

        if (format === 'json') {
          fs.writeFileSync(targetFile, JSON.stringify(list, null, 2), 'utf8');
        } else if (format === 'csv') {
          const headers = ['id', 'reference', 'type_demande', 'quartier', 'status', 'created_at', 'nom_citoyen', 'contact_citoyen', 'description'];
          const rows = [headers.join(';')];
          list.forEach(r => {
            const row = headers.map(h => {
              const val = String(r[h] || '').replace(/"/g, '""').replace(/[\r\n]+/g, ' ');
              return `"${val}"`;
            });
            rows.push(row.join(';'));
          });
          fs.writeFileSync(targetFile, rows.join('\n'), 'utf8');
        } else {
          console.error('[ERREUR] Format non supporté. Utilisez json ou csv.');
          process.exit(1);
        }

        console.log(`[SUCCÈS] ${list.length} enregistrements exportés vers : ${targetFile}`);
        break;
      }

      case 'purge-test': {
        if (!options.confirm) {
          console.error('[SÉCURITÉ] Confirmation obligatoire : veuillez ajouter --confirm pour purger les données de test.');
          console.error('Exemple : node server/cli/admin.js purge-test --confirm');
          process.exit(1);
        }
        const result = ReclamationModel.purgeTestRecords();
        console.log(`[SUCCÈS] Purge des données de test effectuée avec succès.`);
        break;
      }

      default:
        printHelp();
        break;
    }
  } catch (error) {
    console.error('[ERREUR]', error.message);
    process.exit(1);
  } finally {
    closeDatabase();
  }
}

if (require.main === module) {
  run();
}
