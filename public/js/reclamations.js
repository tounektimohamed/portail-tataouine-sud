/**
 * Gestion du formulaire citoyen de réclamations et suggestions
 * Connecté à l'API backend officielle de la Commune de Tataouine Sud (POST /api/reclamations)
 * Accessibilité RGAA / WCAG 2.1 AA et génération de récépissé réel
 */

document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("citizenComplaintForm");
  if (!form) return;

  const resultContainer = document.getElementById("formResultContainer");
  const receiptReference = document.getElementById("receiptReference");
  const receiptCategory = document.getElementById("receiptCategory");
  const receiptDate = document.getElementById("receiptDate");
  const btnReset = document.getElementById("btnNewSubmission");
  const submitBtn = form.querySelector("button[type='submit']");

  // Verrou pour empêcher les doubles soumissions simultanées
  let isSubmitting = false;

  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    if (isSubmitting) return;

    // Nettoyage des erreurs précédentes
    clearErrors(form);
    removeGlobalAlert(form);

    const isArabic = document.documentElement.lang === "ar";

    // 1. Récupération des éléments du formulaire
    const typeSelect = document.getElementById("typeDemande");
    const quartierSelect = document.getElementById("quartier");
    const adresseIncident = document.getElementById("adresseIncident");
    const description = document.getElementById("description");
    const nomCitoyen = document.getElementById("nomCitoyen");
    const contactCitoyen = document.getElementById("contactCitoyen");
    const acceptRgpd = document.getElementById("rgpdConsent");

    // 2. Validation côté client (immédiate pour l'ergonomie)
    let isValid = true;

    if (!typeSelect.value) {
      showError(typeSelect, isArabic ? "الرجاء تحديد نوع الطلب أو الإشعار." : "Veuillez sélectionner le type de demande.");
      isValid = false;
    }

    if (!quartierSelect.value) {
      showError(quartierSelect, isArabic ? "الرجاء اختيار العمادة أو الحي المعني." : "Veuillez sélectionner l'arrondissement ou quartier.");
      isValid = false;
    }

    if (!description.value.trim() || description.value.trim().length < 10) {
      showError(description, isArabic ? "الرجاء كتابة وصف دقيق للطلب (10 أحرف على الأقل)." : "Veuillez détailler votre message (au moins 10 caractères).");
      isValid = false;
    }

    if (!acceptRgpd.checked) {
      showError(acceptRgpd, isArabic ? "يجب الموافقة على شروط معالجة المعطيات البلدية." : "Vous devez accepter le traitement de votre demande par les services municipaux.");
      isValid = false;
    }

    if (!isValid) {
      const firstError = form.querySelector("[aria-invalid='true']");
      if (firstError) firstError.focus();
      return;
    }

    // 3. Préparation de la transmission réelle à l'API
    isSubmitting = true;
    const originalBtnText = submitBtn.innerHTML;
    submitBtn.disabled = true;
    submitBtn.setAttribute("aria-busy", "true");
    submitBtn.textContent = isArabic ? "جاري الإرسال والتسجيل بالخادم البلدي..." : "Enregistrement officiel en cours sur le serveur communal...";

    const payload = {
      typeDemande: typeSelect.value,
      quartier: quartierSelect.value,
      adresseIncident: adresseIncident ? adresseIncident.value.trim() : "",
      description: description.value.trim(),
      nomCitoyen: nomCitoyen ? nomCitoyen.value.trim() : "",
      contactCitoyen: contactCitoyen ? contactCitoyen.value.trim() : "",
      rgpdConsent: acceptRgpd.checked
    };

    try {
      const response = await fetch("/api/reclamations", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Accept": "application/json"
        },
        body: JSON.stringify(payload)
      });

      let data = null;
      try {
        data = await response.json();
      } catch (parseErr) {
        throw new Error("Réponse serveur illisible");
      }

      if (response.ok && data && data.success) {
        // SUCCÈS CONFIRMÉ PAR LE SERVEUR ET LA BASE DE DONNÉES
        const now = new Date();
        const formattedDate = now.toLocaleDateString(isArabic ? "ar-TN" : "fr-FR", {
          year: "numeric",
          month: "long",
          day: "numeric",
          hour: "2-digit",
          minute: "2-digit"
        });

        // Renseignement du récépissé avec la référence officielle réelle du serveur
        if (receiptReference) receiptReference.textContent = data.reference;
        if (receiptCategory) receiptCategory.textContent = typeSelect.options[typeSelect.selectedIndex].text;
        if (receiptDate) receiptDate.textContent = formattedDate;

        // Si le citoyen est connecté, sa requête est rattachée à son espace
        if (data.linkedToAccount && resultContainer) {
          const linkBox = document.createElement("div");
          linkBox.className = "form-alert alert-info";
          linkBox.setAttribute("role", "status");
          linkBox.style.marginTop = "1rem";
          const link = data.espaceUrl && data.espaceUrl.startsWith("/")
            ? `<a href="${data.espaceUrl}" style="color:var(--color-primary);font-weight:700;text-decoration:underline;">${isArabic ? "مراجعة الحالة" : "Suivre cette requête"}</a>`
            : "";
          linkBox.innerHTML = `<span aria-hidden="true">🔗</span><div><strong>${isArabic ? "ربطت بملفكم الشخصي" : "Requête rattachée à votre compte"}</strong> — ${link || (isArabic ? "تابعوها من فضاء المواطن." : "suivez-la depuis votre espace citoyen.")}</div>`;
          resultContainer.appendChild(linkBox);
        } else if (!data.linkedToAccount && resultContainer) {
          const inviteBox = document.createElement("div");
          inviteBox.className = "form-alert alert-info";
          inviteBox.setAttribute("role", "status");
          inviteBox.style.marginTop = "1rem";
inviteBox.innerHTML =
            `<span aria-hidden="true">👤</span><div>` +
            (isArabic
              ? "<strong>سجلوا الدخول</strong> لربط إشعاركم ومتابعته من فضاء المواطن.&nbsp;<a href='/connexion' style='color:var(--color-primary);font-weight:700;text-decoration:underline;'>تسجيل الدخول</a>"
              : "<strong>Astuce :</strong> connectez-vous pour rattacher ce signalement à votre compte et le suivre en ligne.&nbsp;<a href='/connexion' style='color:var(--color-primary);font-weight:700;text-decoration:underline;'>Se connecter</a>") +
            `</div>`;
          resultContainer.appendChild(inviteBox);
        }

        // Masquage du formulaire et affichage du récépissé accessible
        form.style.display = "none";
        if (resultContainer) {
          resultContainer.style.display = "block";
          resultContainer.focus();
        }
      } else {
        // ÉCHEC CÔTÉ SERVEUR (ex: 400 Validation ou 429 Rate limit)
        // Les données saisies sont STRICTEMENT CONSERVÉES dans le formulaire
        if (data && data.errors) {
          let hasFocused = false;
          for (const [field, msg] of Object.entries(data.errors)) {
            const fieldEl = document.getElementById(field);
            if (fieldEl) {
              showError(fieldEl, msg);
              if (!hasFocused) {
                fieldEl.focus();
                hasFocused = true;
              }
            } else {
              showGlobalAlert(form, msg, "error");
            }
          }
        } else {
          const msg = data && data.message ? data.message : (isArabic ? "حدث خطأ أثناء تسجيل المعطيات." : "Une erreur est survenue lors de l'enregistrement de votre demande.");
          showGlobalAlert(form, msg, "error");
        }
      }
    } catch (networkError) {
      // SERVEUR INACCESSIBLE OU ERREUR RÉSEAU
      // Les données saisies sont CONSERVÉES
      const serverErrMsg = isArabic
        ? "تعذر الاتصال بالخادم البلدي حالياً. بياناتكم محفوظة في الاستمارة، يرجى التأكد من تشغيل الخادم وإعادة المحاولة."
        : "Le serveur municipal est temporairement indisponible ou injoignable. Vos données sont conservées dans le formulaire, veuillez réessayer.";
      showGlobalAlert(form, serverErrMsg, "error");
    } finally {
      // Rétablissement du bouton de soumission
      isSubmitting = false;
      submitBtn.disabled = false;
      submitBtn.removeAttribute("aria-busy");
      submitBtn.innerHTML = originalBtnText;
    }
  });

  // Bouton « Effectuer un autre signalement » (réinitialisation après succès confirmé)
  if (btnReset) {
    btnReset.addEventListener("click", () => {
      form.reset();
      clearErrors(form);
      removeGlobalAlert(form);
      form.style.display = "block";
      if (resultContainer) resultContainer.style.display = "none";
      const firstInput = form.querySelector("input, select");
      if (firstInput) firstInput.focus();
    });
  }
});

function showError(inputElement, message) {
  inputElement.setAttribute("aria-invalid", "true");
  
  const errorSpan = document.createElement("div");
  errorSpan.className = "form-hint form-error-msg";
  errorSpan.setAttribute("role", "alert");
  errorSpan.style.color = "var(--color-accent-red)";
  errorSpan.style.fontWeight = "600";
  errorSpan.style.marginTop = "0.35rem";
  errorSpan.textContent = message;

  const errorId = `err-${inputElement.id}`;
  errorSpan.id = errorId;
  inputElement.setAttribute("aria-describedby", errorId);

  const parent = inputElement.closest(".form-group") || inputElement.parentElement;
  parent.appendChild(errorSpan);
}

function clearErrors(form) {
  form.querySelectorAll("[aria-invalid='true']").forEach(el => {
    el.removeAttribute("aria-invalid");
    el.removeAttribute("aria-describedby");
  });
  form.querySelectorAll(".form-error-msg").forEach(el => el.remove());
}

function showGlobalAlert(form, message, type = "error") {
  removeGlobalAlert(form);
  const alertBox = document.createElement("div");
  alertBox.className = "form-alert global-form-alert " + (type === "error" ? "alert-danger" : "alert-info");
  alertBox.setAttribute("role", "alert");
  alertBox.setAttribute("tabindex", "-1");
  alertBox.style.marginTop = "1rem";
  alertBox.style.marginBottom = "1rem";
  alertBox.style.padding = "1rem";
  alertBox.style.borderRadius = "var(--radius-md)";
  alertBox.style.backgroundColor = type === "error" ? "#fee2e2" : "#e0f2fe";
  alertBox.style.color = type === "error" ? "#991b1b" : "#075985";
  alertBox.style.border = type === "error" ? "1px solid #f87171" : "1px solid #7dd3fc";
  alertBox.style.fontWeight = "600";
  alertBox.textContent = message;

  const submitContainer = form.querySelector("button[type='submit']").closest("div");
  form.insertBefore(alertBox, submitContainer);
  alertBox.focus();
}

function removeGlobalAlert(form) {
  form.querySelectorAll(".global-form-alert").forEach(el => el.remove());
}
