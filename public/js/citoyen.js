/**
 * Espace Citoyen - helpers partagés
 * Commune de Tataouine Sud : session, bilinguisme dynamique, statuts des requêtes
 */

const Citoyen = {
  STATUS_LABELS: {
    nouveau: { fr: "Nouvelle", ar: "جديد" },
    recue: { fr: "Reçue", ar: "تم الاستلام" },
    en_cours: { fr: "En cours", ar: "قيد المعالجة" },
    traitee: { fr: "Traitée", ar: "معالجة" },
    classee: { fr: "Classée", ar: "مغلقة" },
    rejetee: { fr: "Rejetée", ar: "مرفوض" }
  },

  TYPE_LABELS: {
    voirie: { fr: "Voirie & Chaussée dégradée", ar: "صيانة الطرقات والحفر" },
    eclairage: { fr: "Éclairage public en panne", ar: "عطب بالتنوير العمومي" },
    proprete: { fr: "Propreté & Dépôt sauvage", ar: "النظافة ومصبات الفضلات" },
    "espaces-verts": { fr: "Entretien des espaces verts", ar: "صيانة المناطق الخضراء" },
    suggestion: { fr: "Proposition / Idée citoyenne", ar: "مقترح مواطني" },
    autre: { fr: "Autre demande municipale", ar: "طلب بلدي آخر" }
  },

  QUARTIER_LABELS: {
    "ville-sud": { fr: "Tataouine Ville Sud", ar: "تطاوين المدينة الجنوبية" },
    "el-ghorghar": { fr: "El Ghorghar", ar: "الغرغار" },
    maztouria: { fr: "Maztouria", ar: "مزطورة" },
    rogba: { fr: "Rogba", ar: "الرقبة" },
    "bir-lahmar-sud": { fr: "Bir Lahmar Sud", ar: "بئر الأحمر الجنوبية" }
  },

  lang() {
    return document.documentElement.lang === "ar" ? "ar" : "fr";
  },

  t(mapKey, fallback) {
    const map = typeof mapKey === "string" ? { fr: mapKey, ar: mapKey } : mapKey;
    const lang = this.lang();
    return map[lang] || map.fr || fallback || "";
  },

  /** Récupère la session courante ; null si non connecté */
  async getSession() {
    try {
      const res = await fetch("/api/citoyen/session", { headers: { Accept: "application/json" } });
      const data = await res.json();
      return data && data.success ? data.citizen : null;
    } catch (err) {
      return null;
    }
  },

  /** Déconnexion puis redirection */
  async logout(redirectTo) {
    try {
      await fetch("/api/citoyen/deconnexion", { method: "POST", headers: { Accept: "application/json" } });
    } catch (err) { /* déjà déconnecté */ }
    window.location.href = redirectTo || "/connexion";
  },

  /** Formate une date ISO en fr-FR ou ar-TN */
  formatDate(iso, lang) {
    const l = lang || this.lang();
    const d = new Date(iso);
    if (isNaN(d.getTime())) return iso || "";
    return d.toLocaleString(l === "ar" ? "ar-TN" : "fr-FR", {
      year: "numeric", month: "long", day: "numeric",
      hour: "2-digit", minute: "2-digit"
    });
  },

  badgeClass(status) {
    switch (status) {
      case "traitee": return "badge-validation";
      case "en_cours":
      case "recue": return "badge-amber";
      case "nouveau": return "badge-info";
      case "rejetee": return "badge-green";
      default: return "";
    }
  }
};