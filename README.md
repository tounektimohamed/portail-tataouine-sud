# Portail municipal de Tataouine Sud — Espace Citoyen

Déploiement Vercel du portail bilingue FR/AR. Ce répertoire ajoute l'**Espace Citoyen**
(inscription, connexion, suivi de requêtes) au site existant sans en changer l'identité visuelle.

## Architecture

- **Backend** : Node.js natif sans dépendance (`node:sqlite`, `node:crypto`), réutilisé entre
  le serveur local et la fonction serverless (`api/server.js`).
- **Base de données** : SQLite. En Vercel la base est éphémère dans `/tmp` (démo). Le schéma
  complet est embarqué dans `server/models/db.js` (`EMBEDDED_SCHEMA`) car Vercel ne bundle pas
  toujours les fichiers `.sql`.

## Comptes par défaut (démonstration)

| Rôle    | Identifiant        | Mot de passe       |
|---------|--------------------|--------------------|
| Admin   | `admin`            | `TataouineSud#2026`|
| Citoyen | à créer (formulaire)| —                  |

## Espace Citoyen

### Pages publiques
- `/inscription` — création du compte (prénom, nom, email, téléphone facultatif, mot de
  passe + confirmation, langue FR/AR, CGU + consentement RGPD / Loi 2004-63).
- `/connexion` — connexion, message d'erreur neutre (ne révèle pas l'existence d'un compte).
- `/mot-de-passe-oublie` — demande de réinitialisation. **Aucun service email n'est configuré** :
  la réponse est neutre et `demo:true ; emailServiceConfigured:false` — aucun courriel n'est
  jamais simulé ni envoyé.

### Pages protégées (vérification serveur, redirection vers `/connexion` sans session)
- `/espace-citoyen` — tableau de bord (statistiques + requêtes récentes).
- `/espace-citoyen/requetes` — liste des requêtes du compte (filtres par statut).
- `/espace-citoyen/requetes/:reference` — détail + historique de traitement.
- `/espace-citoyen/profil` — mise à jour du profil et changement de mot de passe.

### Sécurité
- Mots de passe hachés **scrypt** + sel, jamais en clair.
- Sessions par cookie `citizen_session` (HttpOnly, SameSite=Strict, 4 h, Secure en prod).
- Verrouillage du compte 15 min après 5 échecs de connexion.
- Changement de mot de passe : invalidation des **autres** sessions, session courante conservée.
- Requêtes : rattachement `citizen_id` effectué **côté serveur** à partir de la session
  (jamais depuis le navigateur) ; vérification de propriété (`WHERE citizen_id = ?`) sur
  chaque consultation — un citoyen ne voit jamais les requêtes d'un autre (404).
- Rate limiting global (20 requêtes/IP/10 min, configurable via
  `RATE_LIMIT_MAX_REQUESTS` / `RATE_LIMIT_WINDOW_MS`).
- Les requêtes **historiques** (avant le compte) ne sont pas rattachées automatiquement.

## API

| Méthode | Route | Description |
|---------|-------|-------------|
| POST | `/api/citoyen/inscription` | Création du compte |
| POST | `/api/citoyen/connexion` | Connexion (cookie) |
| POST | `/api/citoyen/deconnexion` | Déconnexion |
| GET | `/api/citoyen/session` | Session courante |
| PATCH | `/api/citoyen/profil` | Mise à jour du profil |
| POST | `/api/citoyen/changer-mot-de-passe` | Changement de mot de passe |
| POST | `/api/citoyen/mot-de-passe-oublie` | Demande de réinitialisation |
| POST | `/api/citoyen/reinitialisation-mot-de-passe` | Réinitialisation (jeton) |
| GET | `/api/citoyen/requetes` | Requêtes du compte (filtre `status=`) |
| GET | `/api/citoyen/requetes/:reference` | Détail (propriété vérifiée) |
| GET | `/api/citoyen/statistiques` | Statistiques du compte |

## Tests

Démarrage local : `PORT=4114 RATE_LIMIT_MAX_REQUESTS=1000 node api/server.js`
puis appels curl (voir historique de session). Vérifications couvertes : validation
d'inscription, neutralité de connexion, isolation A/B entre citoyens, 404 propriété,
verrouillage, non-régression anonyme et admin.

## Déploiement

```bash
vercel --prod --token=*** gestionné en variable d'environnement
```

Adresse : https://portail-tataouine-sud.vercel.app