/**
 * Logique Frontend du Tableau de Bord d'Administration
 * Commune de Tataouine Sud
 */

let currentUser = null;
let currentDetailRef = null;

document.addEventListener("DOMContentLoaded", async () => {
  // 1. Vérifier la session active
  const isAuthed = await checkSession();
  if (!isAuthed) return;

  // 2. Charger les données initiales
  await loadReclamations();

  // 3. Écouteurs d'événements
  setupEventListeners();
});

async function checkSession() {
  try {
    const res = await fetch("/api/admin/me");
    if (!res.ok) {
      window.location.href = "/admin/login";
      return false;
    }
    const data = await res.json();
    currentUser = data.user;

    // Mise à jour de l'en-tête
    const userNameEl = document.getElementById("userName");
    const userBadgeEl = document.getElementById("userBadge");

    if (userNameEl) userNameEl.textContent = currentUser.fullName || currentUser.username;
    if (userBadgeEl) {
      const isResp = currentUser.role === "responsable_service";
      userBadgeEl.textContent = isResp ? "Responsable de Service" : "Agent Municipal";
      userBadgeEl.className = isResp ? "badge-role badge-responsable" : "badge-role badge-agent";

      // Afficher les contrôles réservés aux responsables
      if (isResp) {
        document.getElementById("btnExportCsv").style.display = "inline-flex";
        document.getElementById("btnAuditLogs").style.display = "inline-flex";
      } else {
        document.querySelectorAll(".resp-only").forEach(el => el.remove());
      }
    }

    return true;
  } catch (err) {
    window.location.href = "/admin/login";
    return false;
  }
}

function setupEventListeners() {
  // Filtres
  document.getElementById("filterStatus").addEventListener("change", loadReclamations);
  document.getElementById("filterCategory").addEventListener("change", loadReclamations);
  document.getElementById("filterQuartier").addEventListener("change", loadReclamations);

  document.getElementById("btnResetFilters").addEventListener("click", () => {
    document.getElementById("filterStatus").value = "";
    document.getElementById("filterCategory").value = "";
    document.getElementById("filterQuartier").value = "";
    loadReclamations();
  });

  // Déconnexion
  document.getElementById("btnLogout").addEventListener("click", async () => {
    try {
      await fetch("/api/admin/logout", { method: "POST" });
    } finally {
      window.location.href = "/admin/login";
    }
  });

  // Fermeture modale de détail
  const closeModal = () => {
    document.getElementById("detailModal").style.display = "none";
    currentDetailRef = null;
  };
  document.getElementById("btnCloseModal").addEventListener("click", closeModal);
  document.getElementById("btnCloseModalFooter").addEventListener("click", closeModal);

  // Mise à jour du statut
  document.getElementById("btnSaveStatus").addEventListener("click", saveReclamationStatus);

  // Export CSV
  const btnExport = document.getElementById("btnExportCsv");
  if (btnExport) {
    btnExport.addEventListener("click", () => {
      const status = document.getElementById("filterStatus").value;
      const category = document.getElementById("filterCategory").value;
      const quartier = document.getElementById("filterQuartier").value;

      const params = new URLSearchParams();
      params.set("format", "csv");
      if (status) params.set("status", status);
      if (category) params.set("category", category);
      if (quartier) params.set("quartier", quartier);

      window.location.href = `/api/admin/reclamations/export?${params.toString()}`;
    });
  }

  // Journaux d'audit
  const btnAudit = document.getElementById("btnAuditLogs");
  if (btnAudit) {
    btnAudit.addEventListener("click", openAuditLogsModal);
    const closeAudit = () => { document.getElementById("auditModal").style.display = "none"; };
    document.getElementById("btnCloseAuditModal").addEventListener("click", closeAudit);
    document.getElementById("btnCloseAuditFooter").addEventListener("click", closeAudit);
  }
}

async function loadReclamations() {
  const tableBody = document.getElementById("reclamationsTableBody");
  const countEl = document.getElementById("reclamationsCount");

  const status = document.getElementById("filterStatus").value;
  const category = document.getElementById("filterCategory").value;
  const quartier = document.getElementById("filterQuartier").value;

  const params = new URLSearchParams();
  if (status) params.set("status", status);
  if (category) params.set("category", category);
  if (quartier) params.set("quartier", quartier);

  try {
    const res = await fetch(`/api/admin/reclamations?${params.toString()}`);
    if (!res.ok) throw new Error("Erreur de chargement");
    const json = await res.json();
    const list = json.data || [];

    if (countEl) countEl.textContent = list.length;
    updateStats(list);

    if (list.length === 0) {
      tableBody.innerHTML = `<tr><td colspan="7" style="text-align: center; padding: 2rem; color: var(--admin-text-muted);">Aucun signalement ne correspond aux critères sélectionnés.</td></tr>`;
      return;
    }

    tableBody.innerHTML = list.map(item => `
      <tr>
        <td><strong style="color: var(--admin-amber);">${escapeHtml(item.reference)}</strong></td>
        <td>${formatDate(item.createdAt)}</td>
        <td><span style="font-weight: 500;">${escapeHtml(formatCategory(item.typeDemande))}</span></td>
        <td>${escapeHtml(formatQuartier(item.quartier))}</td>
        <td><span class="status-badge status-${item.status}">${escapeHtml(formatStatus(item.status))}</span></td>
        <td><span style="color: var(--admin-text-muted); font-size: 0.85rem;">${escapeHtml(item.nomCitoyenMasque)}</span></td>
        <td style="text-align: right;">
          <button class="btn-primary-admin" style="padding: 0.35rem 0.75rem; font-size: 0.82rem;" onclick="openDetailModal('${escapeHtml(item.reference)}')">
            Examiner &rarr;
          </button>
        </td>
      </tr>
    `).join("");
  } catch (e) {
    tableBody.innerHTML = `<tr><td colspan="7" style="text-align: center; padding: 2rem; color: var(--admin-red);">Erreur lors du chargement des signalements.</td></tr>`;
  }
}

function updateStats(list) {
  const total = list.length;
  const nouveaux = list.filter(r => r.status === "nouveau" || r.status === "recue").length;
  const enCours = list.filter(r => r.status === "en_cours").length;
  const traites = list.filter(r => r.status === "traitee").length;

  document.getElementById("statTotal").textContent = total;
  document.getElementById("statNouveaux").textContent = nouveaux;
  document.getElementById("statEnCours").textContent = enCours;
  document.getElementById("statTraites").textContent = traites;
}

async function openDetailModal(reference) {
  currentDetailRef = reference;
  const modal = document.getElementById("detailModal");
  const modalAlert = document.getElementById("modalAlert");
  modalAlert.style.display = "none";

  try {
    const res = await fetch(`/api/admin/reclamations/${reference}`);
    if (!res.ok) throw new Error("Introuvable");
    const json = await res.json();
    const d = json.data;

    document.getElementById("modalRefTitle").textContent = `Signalement ${d.reference}`;
    document.getElementById("detailRef").textContent = d.reference;
    document.getElementById("detailDate").textContent = formatDate(d.createdAt);
    document.getElementById("detailCategory").textContent = formatCategory(d.typeDemande);
    document.getElementById("detailQuartier").textContent = formatQuartier(d.quartier);
    document.getElementById("detailAdresse").textContent = d.adresseIncident || "(Non précisée)";
    document.getElementById("detailCitizen").textContent = d.nomCitoyen;
    document.getElementById("detailContact").textContent = d.contactCitoyen;
    document.getElementById("detailDescription").textContent = d.description;

    const headerStatus = document.getElementById("modalHeaderStatus");
    headerStatus.textContent = formatStatus(d.status);
    headerStatus.className = `status-badge status-${d.status}`;

    document.getElementById("updateStatusSelect").value = d.status;
    document.getElementById("updateStatusNote").value = "";

    modal.style.display = "flex";
  } catch (err) {
    alert("Impossible d'ouvrir le détail de cette demande.");
  }
}

async function saveReclamationStatus() {
  if (!currentDetailRef) return;

  const newStatus = document.getElementById("updateStatusSelect").value;
  const note = document.getElementById("updateStatusNote").value.trim();
  const btn = document.getElementById("btnSaveStatus");
  const modalAlert = document.getElementById("modalAlert");

  btn.disabled = true;
  btn.textContent = "Enregistrement...";

  try {
    const res = await fetch(`/api/admin/reclamations/${currentDetailRef}/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: newStatus, note })
    });

    const json = await res.json();

    if (res.ok && json.success) {
      modalAlert.textContent = `Statut mis à jour avec succès : [${formatStatus(newStatus)}]. Action tracée dans le registre.`;
      modalAlert.style.display = "block";

      const headerStatus = document.getElementById("modalHeaderStatus");
      headerStatus.textContent = formatStatus(newStatus);
      headerStatus.className = `status-badge status-${newStatus}`;

      // Rafraîchir la liste en arrière-plan
      loadReclamations();
    } else {
      modalAlert.className = "alert-box alert-error";
      modalAlert.textContent = json.message || "Échec de mise à jour.";
      modalAlert.style.display = "block";
    }
  } catch (e) {
    modalAlert.className = "alert-box alert-error";
    modalAlert.textContent = "Erreur de communication avec le serveur.";
    modalAlert.style.display = "block";
  } finally {
    btn.disabled = false;
    btn.textContent = "Enregistrer le statut";
  }
}

async function openAuditLogsModal() {
  const modal = document.getElementById("auditModal");
  const tableBody = document.getElementById("auditTableBody");
  modal.style.display = "flex";

  try {
    const res = await fetch("/api/admin/audit-logs?limit=50");
    if (!res.ok) throw new Error("Accès refusé");
    const json = await res.json();
    const logs = json.data || [];

    if (logs.length === 0) {
      tableBody.innerHTML = `<tr><td colspan="6" style="text-align: center; padding: 1.5rem;">Aucun journal d'audit enregistré.</td></tr>`;
      return;
    }

    tableBody.innerHTML = logs.map(l => `
      <tr>
        <td style="white-space: nowrap; font-size: 0.8rem;">${formatDate(l.created_at)}</td>
        <td><strong>${escapeHtml(l.username || 'Système')}</strong></td>
        <td><span class="badge-role badge-agent" style="font-size: 0.72rem;">${escapeHtml(l.action)}</span></td>
        <td>${escapeHtml(l.target_id || '-')}</td>
        <td style="font-size: 0.85rem; max-width: 300px; overflow: hidden; text-overflow: ellipsis;">${escapeHtml(l.details || '')}</td>
        <td style="font-size: 0.8rem; color: var(--admin-text-muted);">${escapeHtml(l.ip_address || '-')}</td>
      </tr>
    `).join("");
  } catch (err) {
    tableBody.innerHTML = `<tr><td colspan="6" style="text-align: center; color: var(--admin-red); padding: 1.5rem;">Erreur de chargement des journaux d'audit.</td></tr>`;
  }
}

// Utilitaires de formatage
function formatDate(isoStr) {
  if (!isoStr) return "-";
  const d = new Date(isoStr);
  return d.toLocaleDateString("fr-FR", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}

function formatStatus(status) {
  const map = {
    nouveau: "Nouveau",
    recue: "Reçue",
    en_cours: "En cours",
    traitee: "Traitée",
    classee: "Classée",
    rejetee: "Rejetée"
  };
  return map[status] || status;
}

function formatCategory(cat) {
  const map = {
    voirie: "Voirie & Chaussée",
    eclairage: "Éclairage public",
    proprete: "Propreté & Déchets",
    "espaces-verts": "Espaces verts",
    suggestion: "Suggestion citoyenne",
    autre: "Autre demande"
  };
  return map[cat] || cat;
}

function formatQuartier(q) {
  const map = {
    "ville-sud": "Tataouine Ville Sud",
    "el-ghorghar": "El Ghorghar",
    maztouria: "Maztouria",
    rogba: "Rogba",
    "bir-lahmar-sud": "Bir Lahmar Sud"
  };
  return map[q] || q;
}

function escapeHtml(str) {
  if (!str) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}
