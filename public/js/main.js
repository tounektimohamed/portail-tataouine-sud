/**
 * Logique principale du portail communal de Tataouine Sud
 * Gestion de l'accessibilité, du bilinguisme FR/AR, du menu mobile et des accordéons
 */

document.addEventListener("DOMContentLoaded", () => {
  initLanguage();
  initNavigation();
  initAccordions();
  initActiveNavLink();
  initFilters();
  initCitoyenLinks();
});

/* =========================================
   1. GESTION DU BILINGUISME (FR / AR & LTR / RTL)
   ========================================= */
function initLanguage() {
  const savedLang = localStorage.getItem("tataouine_lang") || "fr";
  applyLanguage(savedLang);

  const langButtons = document.querySelectorAll(".btn-lang");
  langButtons.forEach(btn => {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      const currentLang = document.documentElement.lang || "fr";
      const newLang = currentLang === "fr" ? "ar" : "fr";
      applyLanguage(newLang);
    });
  });
}

function applyLanguage(lang) {
  const isArabic = lang === "ar";
  document.documentElement.lang = isArabic ? "ar" : "fr";
  document.documentElement.dir = isArabic ? "rtl" : "ltr";
  localStorage.setItem("tataouine_lang", lang);

  // Mise à jour des boutons de changement de langue
  const langButtons = document.querySelectorAll(".btn-lang");
  langButtons.forEach(btn => {
    const labelSpan = btn.querySelector(".lang-label") || btn;
    labelSpan.textContent = isArabic ? "Français" : "عربي";
    btn.setAttribute("aria-label", isArabic ? "Passer au français" : "التحويل إلى اللغة العربية");
  });

  // Mise à jour de tous les éléments ayant data-fr et data-ar
  document.querySelectorAll("[data-fr][data-ar]").forEach(el => {
    const text = isArabic ? el.getAttribute("data-ar") : el.getAttribute("data-fr");
    if (el.tagName === "INPUT" || el.tagName === "TEXTAREA") {
      el.placeholder = text;
    } else {
      el.textContent = text;
    }
  });

  // Événement personnalisé
  window.dispatchEvent(new CustomEvent("languageChanged", { detail: { lang } }));
}

/* =========================================
   2. NAVIGATION RESPONSIVE & MENU MOBILE
   ========================================= */
function initNavigation() {
  const toggleBtn = document.querySelector(".btn-menu-toggle");
  const mobileDrawer = document.querySelector(".mobile-nav-drawer");
  const dropdownToggle = document.querySelector(".dropdown-toggle");
  const dropdownMenu = document.querySelector(".dropdown-menu");

  // Menu mobile tiroir
  if (toggleBtn && mobileDrawer) {
    toggleBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const isOpen = mobileDrawer.classList.toggle("is-open");
      toggleBtn.setAttribute("aria-expanded", isOpen);
      toggleBtn.innerHTML = isOpen 
        ? `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M18 6L6 18M6 6l12 12"/></svg>`
        : `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 6h16M4 12h16M4 18h16"/></svg>`;
    });

    // Fermer avec la touche Échap
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && mobileDrawer.classList.contains("is-open")) {
        mobileDrawer.classList.remove("is-open");
        toggleBtn.setAttribute("aria-expanded", "false");
        toggleBtn.innerHTML = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 6h16M4 12h16M4 18h16"/></svg>`;
        toggleBtn.focus();
      }
    });

    // Fermer si clic à l'extérieur
    document.addEventListener("click", (e) => {
      if (!toggleBtn.contains(e.target) && !mobileDrawer.contains(e.target) && mobileDrawer.classList.contains("is-open")) {
        mobileDrawer.classList.remove("is-open");
        toggleBtn.setAttribute("aria-expanded", "false");
        toggleBtn.innerHTML = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 6h16M4 12h16M4 18h16"/></svg>`;
      }
    });
  }

  // Dropdown Desktop "Toutes les rubriques"
  if (dropdownToggle && dropdownMenu) {
    dropdownToggle.addEventListener("click", (e) => {
      e.stopPropagation();
      const isOpen = dropdownMenu.classList.toggle("is-open");
      dropdownToggle.setAttribute("aria-expanded", isOpen);
    });

    document.addEventListener("click", (e) => {
      if (!dropdownToggle.contains(e.target) && !dropdownMenu.contains(e.target)) {
        dropdownMenu.classList.remove("is-open");
        dropdownToggle.setAttribute("aria-expanded", "false");
      }
    });

    dropdownToggle.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        dropdownMenu.classList.remove("is-open");
        dropdownToggle.setAttribute("aria-expanded", "false");
        dropdownToggle.focus();
      }
    });
  }
}

/* =========================================
   3. ACCORDÉONS ACCESSIBLES (WAI-ARIA)
   ========================================= */
function initAccordions() {
  const accordionButtons = document.querySelectorAll(".accordion-btn");

  accordionButtons.forEach(button => {
    button.addEventListener("click", () => {
      const isExpanded = button.getAttribute("aria-expanded") === "true";
      const targetId = button.getAttribute("aria-controls");
      const targetContent = document.getElementById(targetId);

      if (!targetContent) return;

      button.setAttribute("aria-expanded", !isExpanded);
      targetContent.hidden = isExpanded;
    });

    // Support clavier
    button.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        button.click();
      }
    });
  });
}

/* =========================================
   4. LIEN ACTIF DU MENU DE NAVIGATION
   ========================================= */
function initActiveNavLink() {
  const currentPath = window.location.pathname.split("/").pop() || "index.html";
  const links = document.querySelectorAll(".nav-link, .dropdown-item, .mobile-link");

  links.forEach(link => {
    const href = link.getAttribute("href");
    if (href === currentPath || (currentPath === "" && href === "index.html")) {
      link.classList.add("active");
      link.setAttribute("aria-current", "page");
    } else {
      link.classList.remove("active");
      link.removeAttribute("aria-current");
    }
  });
}

/* =========================================
   6. LIEN ESPACE CITOYEN : si une session existe,
      rediriger les boutons « Espace Citoyen » vers le tableau de bord
   ========================================= */
function initCitoyenLinks() {
  const links = document.querySelectorAll('.btn-espace, [data-citoyen-link]');
  if (!links.length) return;

  fetch('/api/citoyen/session', {
    method: 'GET',
    headers: { Accept: 'application/json' },
    credentials: 'same-origin'
  }).then(res => res.json()).then(data => {
    if (!data || !data.success) return;
    links.forEach(link => {
      const href = link.getAttribute('href') || '';
      link.setAttribute('href', '/espace-citoyen');
      link.removeAttribute('data-citoyen-link');
    });
  }).catch(() => { /* non connecté, liens inchangés */ });
}

/* =========================================
   7. FILTRAGE DYNAMIQUE
   ========================================= */
function initFilters() {
  const filterBtns = document.querySelectorAll(".filter-btn");
  if (!filterBtns.length) return;

  filterBtns.forEach(btn => {
    btn.addEventListener("click", () => {
      const filterGroup = btn.closest(".filters-bar");
      filterGroup.querySelectorAll(".filter-btn").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");

      const category = btn.getAttribute("data-category");
      const targetSelector = btn.getAttribute("data-target") || ".filterable-item";
      const items = document.querySelectorAll(targetSelector);

      items.forEach(item => {
        if (category === "all" || item.getAttribute("data-category") === category) {
          item.style.display = "";
        } else {
          item.style.display = "none";
        }
      });
    });
  });
}
