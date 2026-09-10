/**
 * Espace Citoyen - logique des pages protégées
 * espace-citoyen (dashboard) / requetes / detail / profil
 * Ces pages sont servies par l'API après vérification de session côté serveur.
 */

document.addEventListener("DOMContentLoaded", async () => {
  initLogout();

  const citizen = await Citoyen.getSession();
  if (!citizen) {
    window.location.replace("/connexion?redirectTo=" + encodeURIComponent(window.location.pathname));
    return;
  }

  window.__citizen = citizen;

  const greeting = document.getElementById("citoyenGreeting");
  if (greeting) {
    greeting.textContent = `${Citoyen.t({ fr: "Bonjour", ar: "مرحبا" })}, ${citizen.first_name} ${citizen.last_name}`;
  }

  // Applications préférées de langue : on applique la langue du compte
  if (citizen.preferred_language === "ar" && document.documentElement.lang !== "ar") {
    const btn = document.querySelector(".btn-lang");
    if (btn) btn.click();
  }

  if (isDashboardPage()) await loadDashboard(citizen);
  if (isRequetesPage()) initRequetes();
  if (isDetailPage()) await loadDetail(citizen);
  if (isProfilPage()) initProfil(citizen);

  window.addEventListener("languageChanged", () => {
    if (isDashboardPage()) loadDashboard(citizen);
    if (isRequetesPage()) renderRequetes(citizen);
    if (isDetailPage()) loadDetail(citizen);
  });
});

function isDashboardPage() { return document.getElementById("dashboardContent") !== null; }
function isRequetesPage() { return document.getElementById("requetesList") !== null; }
function isDetailPage() { return document.getElementById("detailContent") !== null; }
function isProfilPage() { return document.getElementById("profileForm") !== null; }

function initLogout() {
  const btns = [document.getElementById("btnLogout"), document.getElementById("btnLogoutMobile")];
  btns.forEach(btn => {
    if (btn) btn.addEventListener("click", () => Citoyen.logout("/connexion"));
  });
}

async function api(url, options = {}) {
  const res = await fetch(url, {
    headers: { Accept: "application/json", ...((options.body || {}).json !== false ? { "Content-Type": "application/json" } : {}) },
    ...(options.body ? { body: typeof options.body === "string" ? options.body : JSON.stringify(options.body) } : {}),
    method: options.method || "GET"
  });
  let data = null;
  try { data = await res.json(); } catch (err) { /* vide */ }
  return { ok: res.ok, status: res.status, data };
}

function lang() { return Citoyen.lang(); }

/* ===================================================================
   TABLEAU DE BORD
   =================================================================== */
async function loadDashboard(citizen) {
  const content = document.getElementById("dashboardContent");
  const result = await api("/api/citoyen/statistiques");
  if (!result.ok || !result.data || !result.data.stats) {
    content.innerHTML = `<div class="form-alert alert-error" role="alert">${Citoyen.t({
      fr: "Impossible de charger vos statistiques. Veuillez réessayer.",
      ar: "تعذر تحميل إحصائياتكم. يرجى إعادة المحاولة."
    })}</div>`;
    return;
  }

  const stats = result.data.stats || {};
  const total = stats.total || 0;
  const nouveau = stats.nouveau || 0;
  const recue = stats.recue || 0;
  const enCours = stats.en_cours || 0;
  const traitee = stats.traitee || 0;
  const classee = stats.classee || 0;
  const rejetee = stats.rejetee || 0;

  document.getElementById("statTotal").textContent = total;
  document.getElementById("statEnCours").textContent = nouveau + recue + enCours;
  document.getElementById("statTraitees").textContent = traitee;
  document.getElementById("statCloturees").textContent = classee + rejetee;

  const recent = result.data.recent || [];
  const listEl = document.getElementById("recentList");
  listEl.innerHTML = recent.length
    ? recent.slice(0, 3).map((r) => requestCard(r)).join("")
    : `<div class="card"><div class="card-body"><p style="color:var(--color-text-muted);margin:0;">${Citoyen.t({
        fr: "Aucune requête pour le moment. Déposez votre première demande.",
        ar: "لا توجد مطالب بعد. قدموا طلبكم الأول."
      })}</p></div></div>`;
}

/* ===================================================================
   MES REQUÊTES (liste)
   =================================================================== */
let currentStatus = "toutes";
let currentCitizen = null;

function initRequetes() {
  currentCitizen = window.__citizen;
  const filterBar = document.getElementById("statusFilters");
  if (filterBar) {
    filterBar.querySelectorAll(".filter-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        filterBar.querySelectorAll(".filter-btn").forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        currentStatus = btn.getAttribute("data-status");
        renderRequetes(currentCitizen);
      });
    });
  }
  renderRequetes(currentCitizen);
}

async function renderRequetes(citizen) {
  const listEl = document.getElementById("requetesList");
  listEl.innerHTML = `<p style="color:var(--color-text-muted);">${Citoyen.t({
    fr: "Chargement de vos requêtes...",
    ar: "جاري تحميل مطالبكم..."
  })}</p>`;

  const result = await api(`/api/citoyen/requetes?status=${encodeURIComponent(currentStatus)}`);
  if (!result.ok) {
    listEl.innerHTML = `<div class="form-alert alert-error" role="alert">${Citoyen.t({
      fr: "Impossible de charger vos requêtes. Veuillez réessayer.",
      ar: "تعذر تحميل مطالبكم. يرجى إعادة المحاولة."
    })}</div>`;
    return;
  }

  const data = (result.data && result.data.data) || [];
  listEl.innerHTML = data.length
    ? data.map((r) => requestRow(r)).join("")
    : `<div class="card"><div class="card-body"><p style="color:var(--color-text-muted);margin:0;">${Citoyen.t({
        fr: "Aucune requête dans cette catégorie.",
        ar: "لا توجد مطالب في هذه الفئة."
      })}</p></div></div>`;
}

function requestRow(r) {
  const statusLabel = Citoyen.t(Citoyen.STATUS_LABELS[r.status] || { fr: r.status, ar: r.status }, r.status);
  const typeLabel = Citoyen.t(Citoyen.TYPE_LABELS[r.typeDemande] || { fr: r.typeDemande, ar: r.typeDemande }, r.typeDemande);
  const badge = Citoyen.badgeClass(r.status);
  return `
    <a href="/espace-citoyen/requetes/${encodeURIComponent(r.reference)}" class="card" style="text-decoration:none;color:inherit;display:block;">
      <div class="card-body">
        <div class="card-meta">
          <span class="badge-validation">${r.reference}</span>
          <span class="${badge}">${statusLabel}</span>
        </div>
        <h3 class="card-title" style="margin-block:0.5rem;">${esc(typeLabel)}</h3>
        <p class="card-text" style="margin-bottom:0.5rem;">${esc(r.description || "")}</p>
        <div class="card-meta" style="justify-content:space-between;">
          <span style="font-size:0.85rem;">${Citoyen.formatDate(r.createdAt)}</span>
          <span style="font-size:0.85rem;color:var(--color-primary);font-weight:600;">${Citoyen.t({ fr: "Voir le détail →", ar: "عرض التفاصيل ←" })}</span>
        </div>
      </div>
    </a>`;
}

function requestCard(r) {
  const statusLabel = Citoyen.t(Citoyen.STATUS_LABELS[r.status] || { fr: r.status, ar: r.status }, r.status);
  const typeLabel = Citoyen.t(Citoyen.TYPE_LABELS[r.typeDemande] || { fr: r.typeDemande, ar: r.typeDemande }, r.typeDemande);
  return `
    <a href="/espace-citoyen/requetes/${encodeURIComponent(r.reference)}" class="card" style="text-decoration:none;color:inherit;">
      <div class="card-body">
        <div class="card-meta">
          <span class="badge-validation">${r.reference}</span>
          <span class="${Citoyen.badgeClass(r.status)}">${statusLabel}</span>
        </div>
        <h3 class="card-title" style="margin-block:0.5rem;">${esc(typeLabel)}</h3>
        <p class="card-text">${esc(r.description || "")}</p>
      </div>
    </a>`;
}

/* ===================================================================
   DÉTAIL D'UNE REQUÊTE
   =================================================================== */
async function loadDetail(citizen) {
  const content = document.getElementById("detailContent");
  const pathSegments = window.location.pathname.split("/").filter(Boolean);
  const reference = pathSegments[pathSegments.length - 1] || "";

  const docTitle = document.querySelector("title");
  const breadcrumb = document.getElementById("breadcrumbRef");
  if (breadcrumb) breadcrumb.textContent = reference;
  if (docTitle) docTitle.textContent = `${reference} | Espace citoyen | Tataouine Sud`;

  if (!reference || !/^TAT-\d{4}-REC-\d+$/.test(reference)) {
    content.innerHTML = `<div class="form-alert alert-error" role="alert">${Citoyen.t({
      fr: "Référence de requête invalide.",
      ar: "مرجع الطلب غير صالح."
    })}</div>`;
    return;
  }

  content.innerHTML = `<p style="color:var(--color-text-muted);">${Citoyen.t({
    fr: "Chargement de la requête...",
    ar: "جاري تحميل الطلب..."
  })}</p>`;

  const result = await api(`/api/citoyen/requetes/${encodeURIComponent(reference)}`);
  if (!result.ok) {
    content.innerHTML = `<div class="form-alert alert-error" role="alert">${Citoyen.t({
      fr: "Cette requête est introuvable ou ne vous appartient pas.",
      ar: "هذا الطلب غير موجود أو لا يخصكم."
    })}</div>
    <a href="/espace-citoyen/requetes" class="btn btn-outline">${Citoyen.t({ fr: "Retour à mes requêtes", ar: "العودة إلى مطالبي" })}</a>`;
    return;
  }

  const r = result.data.data;
  const statusLabel = Citoyen.t(Citoyen.STATUS_LABELS[r.status] || { fr: r.status, ar: r.status }, r.status);
  const typeLabel = Citoyen.t(Citoyen.TYPE_LABELS[r.typeDemande] || { fr: r.typeDemande, ar: r.typeDemande }, r.typeDemande);
  const quartierLabel = Citoyen.t(Citoyen.QUARTIER_LABELS[r.quartier] || { fr: r.quartier, ar: r.quartier }, r.quartier);

  const history = (r.historiquePublic || []).slice().reverse().map((h) => `
    <div style="display:flex;gap:1rem;align-items:flex-start;padding:0.75rem 0;border-bottom:1px solid var(--color-border-card);">
      <div style="min-width:120px;font-size:0.82rem;color:var(--color-text-muted);">${Citoyen.formatDate(h.date)}</div>
      <div>
        <div style="font-weight:600;">${esc(h.label || "")}</div>
        <div style="font-size:0.9rem;color:var(--color-text-muted);">${esc(h.description || "")}</div>
      </div>
    </div>`).join("") || `<p style="color:var(--color-text-muted);">${Citoyen.t({
      fr: "Aucun historique disponible.",
      ar: "لا يوجد سجل متاح."
    })}</p>`;

  content.innerHTML = `
    <div class="card" style="margin-bottom:1.5rem;">
      <div class="card-body">
        <div class="card-meta">
          <span class="badge-validation">${r.reference}</span>
          <span class="${Citoyen.badgeClass(r.status)}">${statusLabel}</span>
        </div>
        <h1 style="font-size:1.5rem;color:var(--color-primary);margin-block:0.75rem;">${esc(typeLabel)}</h1>
        <dl style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:1rem;margin:0;">
          <div><dt style="font-weight:600;color:var(--color-primary);font-size:0.85rem;">${Citoyen.t({ fr: "Secteur", ar: "العمادة" })}</dt><dd style="margin:0.2rem 0 0;">${esc(quartierLabel)}</dd></div>
          <div><dt style="font-weight:600;color:var(--color-primary);font-size:0.85rem;">${Citoyen.t({ fr: "Localisation", ar: "الموقع" })}</dt><dd style="margin:0.2rem 0 0;">${esc(r.adresseIncident || "—")}</dd></div>
          <div><dt style="font-weight:600;color:var(--color-primary);font-size:0.85rem;">${Citoyen.t({ fr: "Déposée le", ar: "تاريخ الإيداع" })}</dt><dd style="margin:0.2rem 0 0;">${Citoyen.formatDate(r.createdAt)}</dd></div>
        </dl>
        <p style="margin-top:1rem;">${esc(r.description || "")}</p>
      </div>
    </div>
    <div class="card" style="margin-bottom:1.5rem;">
      <div class="card-body">
        <h2 style="font-size:1.2rem;color:var(--color-primary);" >${Citoyen.t({ fr: "Historique de traitement", ar: "سجل المعالجة" })}</h2>
        ${history}
      </div>
    </div>
    <div style="display:flex;gap:1rem;flex-wrap:wrap;">
      <a href="/espace-citoyen/requetes" class="btn btn-outline">${Citoyen.t({ fr: "Retour à mes requêtes", ar: "العودة إلى مطالبي" })}</a>
      <button type="button" class="btn btn-primary" onclick="window.print();">${Citoyen.t({ fr: "Imprimer", ar: "طباعة" })} 🖨️</button>
    </div>`;
}

/* ===================================================================
   PROFIL (informations + mot de passe)
   =================================================================== */
function initProfil(citizen) {
  const profileForm = document.getElementById("profileForm");
  if (profileForm) {
    document.getElementById("first_name").value = citizen.first_name || "";
    document.getElementById("last_name").value = citizen.last_name || "";
    document.getElementById("emailDisplay").value = citizen.email || "";
    document.getElementById("phone").value = citizen.phone || "";
    document.getElementById("preferred_language").value = citizen.preferred_language || "fr";

    profileForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      clearProfileErrors();
      const fr = lang() === "fr";
      const first = document.getElementById("first_name");
      const last = document.getElementById("last_name");
      const phone = document.getElementById("phone");
      const plang = document.getElementById("preferred_language");
      let ok = true;

      if (first.value.trim().length < 2) { profileError(first, fr ? "Prénom invalide." : "الاسم الأول غير صالح."); ok = false; }
      if (last.value.trim().length < 2) { profileError(last, fr ? "Nom invalide." : "اللقب غير صالح."); ok = false; }
      if (phone.value.trim() && !phone.value.trim().match(/^[+0-9 ()-]{6,25}$/)) { profileError(phone, fr ? "Numéro invalide." : "الرقم غير صالح."); ok = false; }
      if (!ok) return;

      const btn = profileForm.querySelector("button[type='submit']");
      const original = btn.innerHTML;
      btn.disabled = true;
      const result = await api("/api/citoyen/profil", {
        method: "PATCH",
        body: { first_name: first.value.trim(), last_name: last.value.trim(), phone: phone.value.trim(), preferred_language: plang.value }
      });
      btn.disabled = false; btn.innerHTML = original;

      if (result.ok && result.data && result.data.success) {
        profileSuccess(profileForm, fr ? "Profil mis à jour avec succès." : "تم تحديث الملف بنجاح.");
        if (plang.value === "ar" && document.documentElement.lang !== "ar") { document.querySelector(".btn-lang").click(); }
        if (plang.value === "fr" && document.documentElement.lang !== "fr") { document.querySelector(".btn-lang").click(); }
      } else {
        profileAlert(profileForm, (result.data && result.data.message) || (fr ? "Erreur lors de la mise à jour." : "خطأ أثناء التحديث."));
      }
    });
  }

  const passwordForm = document.getElementById("passwordForm");
  if (passwordForm) {
    passwordForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      clearProfileErrors();
      const fr = lang() === "fr";
      const oldPwd = document.getElementById("oldPassword");
      const newPwd = document.getElementById("newPassword");
      const confirmPwd = document.getElementById("confirmPassword");
      let ok = true;

      if (!oldPwd.value) { profileError(oldPwd, fr ? "Mot de passe actuel requis." : "كلمة السر الحالية مطلوبة."); ok = false; }
      const pwdRules = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,128}$/;
      if (!pwdRules.test(newPwd.value)) {
        profileError(newPwd, fr ? "8 à 128 caractères avec majuscule, minuscule et chiffre." : "8 إلى 128 حرفا مع حرف كبير وحرف صغير ورقم.");
        ok = false;
      }
      if (newPwd.value !== confirmPwd.value) { profileError(confirmPwd, fr ? "Les deux mots de passe ne correspondent pas." : "كلمتا السر غير متطابقتين."); ok = false; }
      if (newPwd.value && newPwd.value === oldPwd.value) { profileError(newPwd, fr ? "Le nouveau mot de passe doit être différent." : "كلمة السر الجديدة يجب أن تختلف عن القديمة."); ok = false; }
      if (!ok) return;

      const btn = passwordForm.querySelector("button[type='submit']");
      const original = btn.innerHTML;
      btn.disabled = true;
      const result = await api("/api/citoyen/changer-mot-de-passe", {
        method: "POST",
        body: { oldPassword: oldPwd.value, newPassword: newPwd.value, confirmPassword: confirmPwd.value }
      });
      btn.disabled = false; btn.innerHTML = original;

      if (result.ok && result.data && result.data.success) {
        passwordForm.querySelectorAll("input[type='password']").forEach(i => i.value = "");
        profileSuccess(passwordForm, fr ? "Mot de passe modifié avec succès. Vos autres sessions ont été déconnectées." : "تم تغيير كلمة السر بنجاح. تم فصل الجلسات الأخرى.");
      } else if (result.data && result.data.errors) {
        for (const [k, msg] of Object.entries(result.data.errors)) {
          const el = passwordForm.querySelector(`[name="${k}"], #${k}`);
          if (el) profileError(el, msg);
        }
      } else {
        profileAlert(passwordForm, (result.data && result.data.message) || (fr ? "Erreur lors du changement de mot de passe." : "خطأ أثناء تغيير كلمة السر."));
      }
    });
  }
}

function clearProfileErrors() {
  document.querySelectorAll("[aria-invalid='true']").forEach(el => { el.removeAttribute("aria-invalid"); el.removeAttribute("aria-describedby"); });
  document.querySelectorAll(".form-error-msg").forEach(el => el.remove());
  document.querySelectorAll(".global-form-alert").forEach(el => el.remove());
}

function profileError(input, message) {
  input.setAttribute("aria-invalid", "true");
  const span = document.createElement("div");
  span.className = "form-hint form-error-msg";
  span.setAttribute("role", "alert");
  span.style.color = "var(--color-accent-red)";
  span.style.fontWeight = "600";
  span.textContent = message;
  input.setAttribute("aria-describedby", span.id = `err-${input.id}`);
  (input.closest(".form-group") || input.parentElement).appendChild(span);
}

function profileAlert(form, message) {
  const alertBox = document.createElement("div");
  alertBox.className = "form-alert alert-error global-form-alert";
  alertBox.setAttribute("role", "alert");
  alertBox.textContent = message;
  alertBox.setAttribute("tabindex", "-1");
  const btn = form.querySelector("button[type='submit']");
  form.insertBefore(alertBox, btn ? btn.closest("div") : form.firstChild);
  alertBox.focus();
}

function profileSuccess(form, message) {
  const alertBox = document.createElement("div");
  alertBox.className = "form-alert alert-success global-form-alert";
  alertBox.setAttribute("role", "status");
  alertBox.textContent = message;
  const btn = form.querySelector("button[type='submit']");
  form.insertBefore(alertBox, btn ? btn.closest("div") : form.firstChild);
  alertBox.scrollIntoView({ behavior: "smooth", block: "center" });
}

function esc(text) {
  return String(text == null ? "" : text)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}