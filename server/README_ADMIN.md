# Guide Officiel : Interface d'Administration Protégée - Commune de Tataouine Sud
## بلدية تطاوين الجنوبية &bull; Espace de Gestion et Instruction Citoyenne

Ce guide détaille l'utilisation, la sécurité et l'exploitation de l'interface d'administration protégée intégrée au portail communal de Tataouine Sud.

---

## 1. Accès à l'Interface Web Sécurisée

- **URL de connexion :** `http://localhost:3000/admin/login`
- **Tableau de bord :** `http://localhost:3000/admin/dashboard`
- **Sécurité de session :** Cookie `HttpOnly`, `SameSite=Strict`, expiration à 4 heures d'inactivité.

Toute tentative d'accès à l'interface d'administration sans session active est immédiatement interceptée et redirigée vers la page d'authentification.

---

## 2. Rôles et Niveaux d'Accès (RBAC)

L'interface applique le principe du moindre privilège avec deux profils distincts :

### Profil 1 : Agent Municipal (`agent_municipal`)
- Consultation de la liste des signalements citoyens.
- Filtrage multi-critères : par statut, par catégorie (voirie, éclairage, propreté...) et par arrondissement/imada.
- Protection de la vie privée : le nom et les coordonnées des usagers sont masqués en vue de liste.
- Ouverture de la modale d'instruction technique pour examiner le signalement.
- Changement du statut opérationnel :
  - `recue` : Prise en compte par les services municipaux.
  - `en_cours` : Équipes techniques dépêchées sur place ou instruction en cours.
  - `traitee` : Travaux achevés ou requête satisfaite.

### Profil 2 : Responsable de Service (`responsable_service`)
- Toutes les prérogatives de l'agent municipal.
- Statuts d'autorité étendus :
  - `classee` : Demande classée sans suite avec note administrative obligatoire.
  - `rejetee` : Demande non conforme ou hors compétence communale.
- **Exportation des données :** Bouton « Exporter CSV » filtré sur les colonnes autorisées (les données personnelles de contact non nécessaires sont exclues pour respecter la Loi n° 2004-63).
- **Registre d'audit :** Bouton « Journaux d'audit » permettant de consulter l'historique complet et horodaté de toutes les actions administratives.

---

## 3. Gestion des Comptes Utilisateurs (Ligne de Commande)

Pour des raisons de sécurité, la création de comptes d'administration s'effectue via un outil CLI local sécurisé :

```powershell
# Créer un compte pour un agent traitant
& ".\.runtime\node-v22.14.0-win-x64\node.exe" server/cli/create_admin.js --username agent1 --password "MotDePasseFort2026!" --name "Salah Trabelsi" --role agent_municipal

# Créer un compte pour un chef de service
& ".\.runtime\node-v22.14.0-win-x64\node.exe" server/cli/create_admin.js --username chef_technique --password "MotDePasseFort2026!" --name "Directeur Technique" --role responsable_service
```

Tous les mots de passe sont automatiquement hachés avec l'algorithme `scrypt` et un sel cryptographique aléatoire de 16 octets avant écriture dans SQLite. Aucun mot de passe n'est stocké en clair.

---

## 4. Endpoints API d'Administration

| Méthode | Route | Rôle Exigé | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/admin/login` | Public (Rate-limited) | Connexion, vérification scrypt, émission du cookie HttpOnly |
| `POST` | `/api/admin/logout` | Authentifié | Révocation de la session en base et suppression du cookie |
| `GET` | `/api/admin/me` | Authentifié | Consultation du profil de l'agent connecté |
| `GET` | `/api/admin/reclamations` | Agent | Liste des signalements filtrés avec données nominatives masquées |
| `GET` | `/api/admin/reclamations/:id` | Agent | Fiche complète pour instruction technique (traçabilité d'audit automatique) |
| `PATCH`| `/api/admin/reclamations/:id/status`| Agent / Resp | Mise à jour du statut avec note d'instruction |
| `GET` | `/api/admin/reclamations/export` | Responsable | Export CSV ou JSON des données autorisées |
| `GET` | `/api/admin/audit-logs` | Responsable | Consultation du registre d'audit des actions |

---

## 5. Tests Automatisés de Sécurité

La suite complète de tests de sécurité vérifie les 8 critères impératifs :
```powershell
& ".\.runtime\node-v22.14.0-win-x64\node.exe" tests/test_admin_security.js
```
Résultat : **38/38 tests de sécurité validés**.
