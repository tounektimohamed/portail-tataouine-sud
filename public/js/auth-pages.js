/**
 * Espace Citoyen - logique des pages d'authentification
 * inscription / connexion / mot-de-passe-oublie / reinitialisation-mot-de-passe
 */

document.addEventListener("DOMContentLoaded", () => {
  initInscription();
  initConnexion();
  initForgot();
  initReset();
});

function isArabic() {
  return document.documentElement.lang === "ar";
}

/* ============ COMMUN : affichage des erreurs ============ */
function showFieldError(input, message) {
  input.setAttribute("aria-invalid", "true");
  const errorSpan = document.createElement("div");
  errorSpan.className = "form-hint form-error-msg";
  errorSpan.setAttribute("role", "alert");
  errorSpan.style.color = "var(--color-accent-red)";
  errorSpan.style.fontWeight = "600";
  errorSpan.style.marginTop = "0.35rem";
  errorSpan.textContent = message;
  errorSpan.id = `err-${input.id}`;
  input.setAttribute("aria-describedby", errorSpan.id);
  (input.closest(".form-group") || input.parentElement).appendChild(errorSpan);
}

function clearErrors(form) {
  form.querySelectorAll("[aria-invalid='true']").forEach(el => {
    el.removeAttribute("aria-invalid");
    el.removeAttribute("aria-describedby");
  });
  form.querySelectorAll(".form-error-msg").forEach(el => el.remove());
}

function showAlert(form, message) {
  removeAlert(form);
  const alertBox = document.createElement("div");
  alertBox.className = "form-alert alert-error global-form-alert";
  alertBox.setAttribute("role", "alert");
  alertBox.setAttribute("tabindex", "-1");
  alertBox.textContent = message;
  const submitBtn = form.querySelector("button[type='submit']");
  const container = submitBtn ? submitBtn.closest("div") : form;
  form.insertBefore(alertBox, container);
  alertBox.focus();
}

function showSuccessAlert(form, message) {
  removeAlert(form);
  const alertBox = document.createElement("div");
  alertBox.className = "form-alert alert-success global-form-alert";
  alertBox.setAttribute("role", "status");
  alertBox.setAttribute("tabindex", "-1");
  alertBox.textContent = message;
  const submitBtn = form.querySelector("button[type='submit']");
  const container = submitBtn ? submitBtn.closest("div") : form;
  form.insertBefore(alertBox, container);
  alertBox.focus();
}

function removeAlert(form) {
  form.querySelectorAll(".global-form-alert").forEach(el => el.remove());
}

function setBusy(btn, busyText) {
  btn.disabled = true;
  btn.setAttribute("aria-busy", "true");
  btn.textContent = busyText;
}

function releaseBusy(btn, originalHTML) {
  btn.disabled = false;
  btn.removeAttribute("aria-busy");
  btn.innerHTML = originalHTML;
}

async function postJSON(url, payload) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", "Accept": "application/json" },
    body: JSON.stringify(payload)
  });
  let data = null;
  try { data = await res.json(); } catch (err) { /* corps illisible */ }
  return { ok: res.ok, status: res.status, data };
}

function applyServerErrors(form, errors) {
  let hasFocused = false;
  for (const [field, msg] of Object.entries(errors)) {
    const el = form.querySelector(`[name="${field}"], #${field}`);
    if (el && !el.disabled) {
      showFieldError(el, msg);
      if (!hasFocused) { el.focus(); hasFocused = true; }
    }
  }
}

/* ============ PAGE INSCRIPTION ============ */
function initInscription() {
  const form = document.getElementById("inscriptionForm");
  if (!form) return;

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearErrors(form);
    removeAlert(form);
    const fr = !isArabic();
    let isValid = true;

    const firstName = document.getElementById("first_name");
    const lastName = document.getElementById("last_name");
    const email = document.getElementById("email");
    const phone = document.getElementById("phone");
    const password = document.getElementById("password");
    const passwordConfirm = document.getElementById("password_confirm");
    const acceptTerms = document.getElementById("accept_terms");
    const rgpd = document.getElementById("rgpd_consent");
    const lang = document.getElementById("preferred_language");

    if (!firstName.value.trim() || firstName.value.trim().length < 2) {
      showFieldError(firstName, fr ? "Veuillez indiquer votre prénom (2 caractères min)." : "يرجى إدخال الاسم الأول.");
      isValid = false;
    }
    if (!lastName.value.trim() || lastName.value.trim().length < 2) {
      showFieldError(lastName, fr ? "Veuillez indiquer votre nom (2 caractères min)." : "يرجى إدخال اللقب.");
      isValid = false;
    }
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    if (!emailPattern.test(email.value.trim())) {
      showFieldError(email, fr ? "Adresse électronique invalide." : "البريد الإلكتروني غير صالح.");
      isValid = false;
    }
    if (phone.value.trim() && !phone.value.trim().match(/^[+0-9 ()-]{6,25}$/)) {
      showFieldError(phone, fr ? "Numéro de téléphone invalide." : "رقم الهاتف غير صالح.");
      isValid = false;
    }
    const pwdRules = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,128}$/;
    if (!pwdRules.test(password.value)) {
      showFieldError(password, fr
        ? "Le mot de passe doit comporter 8 à 128 caractères, avec une majuscule, une minuscule et un chiffre."
        : "كلمة السر يجب أن تتضمن 8 إلى 128 حرفا مع حرف كبير وحرف صغير ورقم.");
      isValid = false;
    }
    if (password.value !== passwordConfirm.value) {
      showFieldError(passwordConfirm, fr ? "Les deux mots de passe ne correspondent pas." : "كلمتا السر غير متطابقتين.");
      isValid = false;
    }
    if (!acceptTerms.checked) {
      showFieldError(acceptTerms, fr ? "L'acceptation des conditions est obligatoire." : "الموافقة على الشروط إجبارية.");
      isValid = false;
    }
    if (!rgpd.checked) {
      showFieldError(rgpd, fr ? "Le consentement au traitement des données est obligatoire." : "الموافقة على معالجة المعطيات إجبارية.");
      isValid = false;
    }

    if (!isValid) {
      const firstError = form.querySelector("[aria-invalid='true']");
      if (firstError) firstError.focus();
      return;
    }

    const submitBtn = form.querySelector("button[type='submit']");
    const originalHTML = submitBtn.innerHTML;
    setBusy(submitBtn, fr ? "Création du compte en cours..." : "جاري إنشاء الحساب...");

    let result;
    try {
      result = await postJSON("/api/citoyen/inscription", {
        first_name: firstName.value.trim(),
        last_name: lastName.value.trim(),
        email: email.value.trim(),
        phone: phone.value.trim(),
        password: password.value,
        password_confirm: passwordConfirm.value,
        preferred_language: lang ? lang.value : "fr",
        accept_terms: acceptTerms.checked,
        rgpd_consent: rgpd.checked
      });
    } catch (err) {
      result = { ok: false, data: null };
    } finally {
      releaseBusy(submitBtn, originalHTML);
    }

    if (result.ok && result.data && result.data.success) {
      window.location.href = "/connexion?created=1";
    } else if (result.data && result.data.errors) {
      applyServerErrors(form, result.data.errors);
    } else {
      showAlert(form, (result.data && result.data.message) || (fr
        ? "Une erreur est survenue lors de la création du compte. Veuillez réessayer."
        : "حدث خطأ أثناء إنشاء الحساب. يرجى إعادة المحاولة."));
    }
  });
}

/* ============ PAGE CONNEXION ============ */
function initConnexion() {
  const form = document.getElementById("loginForm");
  if (!form) return;
  const fr = (() => !isArabic())();

  if (new URLSearchParams(window.location.search).get("created") === "1") {
    const successAlert = document.getElementById("successAlert");
    if (successAlert) successAlert.style.display = "flex";
  }

  // Déjà connecté ? redirection directe vers l'espace
  Citoyen.getSession().then((citizen) => {
    if (citizen) {
      window.location.replace("/espace-citoyen");
      return;
    }
    form.addEventListener("submit", handler);
  });

  function handler(e) {
    e.preventDefault();
    clearErrors(form);
    removeAlert(form);

    const identifier = document.getElementById("identifier");
    const password = document.getElementById("password");

    if (!identifier.value.trim()) {
      showFieldError(identifier, fr ? "Veuillez indiquer votre adresse électronique." : "يرجى إدخال البريد الإلكتروني.");
      identifier.focus();
      return;
    }
    if (!password.value) {
      showFieldError(password, fr ? "Veuillez indiquer votre mot de passe." : "يرجى إدخال كلمة السر.");
      password.focus();
      return;
    }

    const submitBtn = form.querySelector("button[type='submit']");
    const originalHTML = submitBtn.innerHTML;
    setBusy(submitBtn, fr ? "Connexion en cours..." : "جاري تسجيل الدخول...");

    postJSON("/api/citoyen/connexion", {
      identifier: identifier.value.trim(),
      password: password.value
    }).then((result) => {
      releaseBusy(submitBtn, originalHTML);
      if (result.ok && result.data && result.data.success) {
        const params = new URLSearchParams(window.location.search);
        let redirect = params.get("redirectTo");
        if (!redirect || !redirect.startsWith("/") || redirect.startsWith("//")) {
          redirect = "/espace-citoyen";
        }
        window.location.href = redirect;
      } else {
        const msg = (result.data && result.data.message) || (fr
          ? "La connexion a échoué. Veuillez réessayer."
          : "فشل تسجيل الدخول. يرجى إعادة المحاولة.");
        showAlert(form, msg);
        password.value = "";
        password.focus();
      }
    }).catch(() => {
      releaseBusy(submitBtn, originalHTML);
      showAlert(form, fr
        ? "Le serveur communal est temporairement indisponible. Veuillez réessayer."
        : "الخادم البلدي غير متاح حاليا. يرجى إعادة المحاولة.");
    });
  }
}

/* ============ PAGE MOT DE PASSE OUBLIÉ ============ */
function initForgot() {
  const form = document.getElementById("forgotForm");
  if (!form) return;
  const fr = !isArabic();

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearErrors(form);
    removeAlert(form);

    const email = document.getElementById("email");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.value.trim())) {
      showFieldError(email, fr ? "Adresse électronique invalide." : "البريد الإلكتروني غير صالح.");
      email.focus();
      return;
    }

    const submitBtn = form.querySelector("button[type='submit']");
    const originalHTML = submitBtn.innerHTML;
    setBusy(submitBtn, fr ? "Traitement de la demande..." : "جاري معالجة الطلب...");

    let result;
    try {
      result = await postJSON("/api/citoyen/mot-de-passe-oublie", { email: email.value.trim() });
    } catch (err) {
      result = { ok: false, data: null };
    } finally {
      releaseBusy(submitBtn, originalHTML);
    }

    if (result.ok && result.data && result.data.success) {
      form.style.display = "none";
      const box = document.createElement("div");
      box.className = "form-alert alert-info";
      box.setAttribute("role", "status");
      box.innerHTML = `<div><strong>${fr ? "Demande enregistrée." : "تم تسجيل الطلب."}</strong>
        <span> ${result.data.message || ""}</span></div>`;
      form.insertAdjacentElement("afterend", box);
      box.focus();
    } else {
      showAlert(form, (result.data && result.data.message) || (fr
        ? "Une erreur est survenue. Veuillez réessayer."
        : "حدث خطأ. يرجى إعادة المحاولة."));
    }
  });
}

/* ============ PAGE RÉINITIALISATION (avec jeton) ============ */
function initReset() {
  const form = document.getElementById("resetForm");
  if (!form) return;
  const fr = !isArabic();

  const params = new URLSearchParams(window.location.search);
  const token = params.get("token") || "";
  if (!token) {
    const box = document.createElement("div");
    box.className = "form-alert alert-error";
    box.setAttribute("role", "alert");
    box.textContent = fr
      ? "Lien de réinitialisation manquant ou incomplet."
      : "رابط إعادة التعيين ناقص أو غير صالح.";
    form.insertAdjacentElement("beforebegin", box);
    form.style.display = "none";
    return;
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearErrors(form);
    removeAlert(form);

    const newPassword = document.getElementById("newPassword");
    const confirmPassword = document.getElementById("confirmPassword");
    const pwdRules = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,128}$/;

    let isValid = true;
    if (!pwdRules.test(newPassword.value)) {
      showFieldError(newPassword, fr
        ? "Le mot de passe doit comporter 8 à 128 caractères, avec une majuscule, une minuscule et un chiffre."
        : "كلمة السر يجب أن تتضمن 8 إلى 128 حرفا مع حرف كبير وحرف صغير ورقم.");
      isValid = false;
    }
    if (newPassword.value !== confirmPassword.value) {
      showFieldError(confirmPassword, fr ? "Les deux mots de passe ne correspondent pas." : "كلمتا السر غير متطابقتين.");
      isValid = false;
    }
    if (!isValid) {
      (form.querySelector("[aria-invalid='true']") || newPassword).focus();
      return;
    }

    const submitBtn = form.querySelector("button[type='submit']");
    const originalHTML = submitBtn.innerHTML;
    setBusy(submitBtn, fr ? "Réinitialisation en cours..." : "جاري إعادة التعيين...");

    let result;
    try {
      result = await postJSON("/api/citoyen/reinitialisation-mot-de-passe", {
        token,
        newPassword: newPassword.value,
        confirmPassword: confirmPassword.value
      });
    } catch (err) {
      result = { ok: false, data: null };
    } finally {
      releaseBusy(submitBtn, originalHTML);
    }

    if (result.ok && result.data && result.data.success) {
      window.location.href = "/connexion?reset=1";
    } else if (result.data && result.data.errors) {
      applyServerErrors(form, result.data.errors);
    } else {
      showAlert(form, (result.data && result.data.message) || (fr
        ? "La réinitialisation a échoué. Veuillez réessayer."
        : "فشلت إعادة التعيين. يرجى إعادة المحاولة."));
    }
  });
}