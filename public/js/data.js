/**
 * Données officielles du portail communal de Tataouine Sud
 * Bilingue FR / AR avec traçabilité des données à valider
 */
const TATAOUINE_DATA = {
  commune: {
    nom_fr: "Commune de Tataouine Sud",
    nom_ar: "بلدية تطاوين الجنوبية",
    slogan_fr: "Le portail citoyen numérique de Tataouine Sud",
    slogan_ar: "البوابة الرقمية للمواطن بتطاوين الجنوبية",
    adresse: "Boulevard de l'Environnement, Tataouine Sud, 3200, Gouvernorat de Tataouine, Tunisie",
    adresse_ar: "شارع البيئة، تطاوين الجنوبية 3200، ولاية تطاوين، الجمهورية التونسية",
    telephone: "+216 [DONNÉE À VALIDER PAR LA COMMUNE]",
    fax: "+216 [DONNÉE À VALIDER PAR LA COMMUNE]",
    email: "contact@commune-tataouinesud.tn [DONNÉE À VALIDER PAR LA COMMUNE]",
    urgences: [
      { nom_fr: "Permanence municipale", nom_ar: "استمرار بلدي", tel: "197 / [DONNÉE À VALIDER]" },
      { nom_fr: "Protection Civile", nom_ar: "الحماية المدنية", tel: "198" },
      { nom_fr: "Service voirie d'urgence", nom_ar: "طوارئ الطرقات", tel: "[DONNÉE À VALIDER]" }
    ],
    horaires: {
      hiver: {
        label_fr: "Période Hivernale (Double séance)",
        label_ar: "التوقيت الشتوي (حصة مزدوجة)",
        semaine: "Lun - Jeu : 08h30-12h30 & 13h30-17h30 | Ven : 08h00-13h00 & 14h30-17h30",
        semaine_ar: "الاثنين - الخميس: 08:30-12:30 و 13:30-17:30 | الجمعة: 08:00-13:00 و 14:30-17:30",
        samedi: "Permanence État Civil : 09h00 - 12h00 [DONNÉE À VALIDER]",
        samedi_ar: "استمرار الحالة المدنية: 09:00 - 12:00 [معطى قيد التأكيد]",
        dimanche: "Fermé / مغلق"
      },
      ete: {
        label_fr: "Période Estivale & Ramadan (Séance unique)",
        label_ar: "التوقيت الصيفي وشهر رمضان (حصة واحدة)",
        semaine: "Du lundi au vendredi : 08h00 - 14h30",
        semaine_ar: "من الاثنين إلى الجمعة: 08:00 - 14:30",
        samedi: "Permanence État Civil : 08h30 - 11h30 [DONNÉE À VALIDER]",
        samedi_ar: "استمرار الحالة المدنية: 08:30 - 11:30 [معطى قيد التأكيد]",
        dimanche: "Fermé / مغلق"
      }
    },
    imadas: [
      { nom_fr: "Tataouine Ville Sud", nom_ar: "تطاوين المدينة الجنوبية" },
      { nom_fr: "El Ghorghar", nom_ar: "الغرغار" },
      { nom_fr: "Maztouria", nom_ar: "مزطورة" },
      { nom_fr: "Rogba", nom_ar: "الرقبة" },
      { nom_fr: "Bir Lahmar Sud / [LISTE À VALIDER PAR LA COMMUNE]", nom_ar: "بئر لحمر الجنوبية / [قائمة قيد التأكيد]" }
    ]
  },

  services_rapides: [
    {
      id: "etat-civil",
      iconClass: "icon-civil",
      iconSvg: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 21h18M3 10h18M5 10v11M9 10v11M15 10v11M19 10v11M12 2L2 7h20L12 2z"/></svg>`,
      titre_fr: "État Civil",
      titre_ar: "الحالة المدنية",
      desc_fr: "Demandes d'extraits de naissance, actes, documents administratifs",
      desc_ar: "استخراج مضامين الولادة، عقود الزواج والوثائق الإدارية",
      lien: "demarches.html#etat-civil"
    },
    {
      id: "emploi-jeunes",
      iconClass: "icon-youth",
      iconSvg: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22v-9M12 13a4 4 0 100-8 4 4 0 000 8zM2 13h5M17 13h5M5 6l3 3M19 6l-3 3"/></svg>`,
      titre_fr: "Espace Emploi Jeunes",
      titre_ar: "فضاء تشغيل الشباب",
      desc_fr: "Opportunités, formations, accompagnement local",
      desc_ar: "فرص العمل، دورات تدريبية، والمرافقة المحلية للمشاريع",
      lien: "associations-jeunesse.html#espace-jeunes"
    },
    {
      id: "signalement",
      iconClass: "icon-signal",
      iconSvg: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 01-3.46 0"/></svg>`,
      titre_fr: "Signalement d'incidents",
      titre_ar: "التبليغ عن الأعطال والشكاوى",
      desc_fr: "Problèmes de voirie, éclairage, environnement",
      desc_ar: "مشاكل صيانة الطرقات، التنوير العمومي، والنظافة والبيئة",
      lien: "reclamations.html"
    }
  ],

  projets: [
    {
      id: "proj-2026-01",
      titre_fr: "Modernisation de l'éclairage public communal (Technologie LED)",
      titre_ar: "تحديث شبكة التنوير العمومي بتقنية LED والموفّرة للطاقة",
      categorie_fr: "Infrastructures & Énergie",
      categorie_ar: "البنية التحتية والطاقة",
      description_fr: "Remplacement progressif des lampadaires traditionnels par des luminaires LED solaires et basse consommation le long des axes structurants.",
      description_ar: "الاستبدال التدريجي للأعمدة التقليدية بمصابيح LED شمسية واقتصادية على طول المحاور الأساسية.",
      date_lancement: "2025",
      echeance: "Fin 2026",
      zone_geographique: "Axes structurants et quartiers prioritaires",
      partenaires: "Commune de Tataouine Sud / Coopération internationale",
      budget_estime: "[DONNÉE À VALIDER PAR LA COMMUNE]",
      progression: 65,
      statut_validation: "valide",
      image: "assets/images/oasis_saharienne.jpg"
    },
    {
      id: "proj-2026-02",
      titre_fr: "Aménagement et verdissement du parc récréatif familial",
      titre_ar: "تهيئة وتشجير المنتزه العائلي والترفيهي",
      categorie_fr: "Cadre de vie & Espaces verts",
      categorie_ar: "إطار الحياة والمساحات الخضراء",
      description_fr: "Création d'espaces de repos ombragés, réfection de l'aire de jeux pour enfants et plantation d'arbres adaptés au climat aride.",
      description_ar: "إحداث فضاءات استراحة مظللة، تجديد منطقة ألعاب الأطفال وغراسة أشجار متأقلمة مع المناخ الجاف.",
      date_lancement: "2026",
      echeance: "2027",
      zone_geographique: "Quartier périphérique Sud",
      partenaires: "Commune de Tataouine Sud / Fonds d'appui local",
      budget_estime: "[DONNÉE À VALIDER PAR LA COMMUNE]",
      progression: 25,
      statut_validation: "a_verifier",
      image: "assets/images/chenini_mosquee.jpg"
    },
    {
      id: "proj-2026-03",
      titre_fr: "Mise en place du portail numérique et guichet citoyen connecté",
      titre_ar: "إرساء البوابة الرقمية وشباك المواطن الذكي",
      categorie_fr: "Transformation Digitale",
      categorie_ar: "التحول الرقمي",
      description_fr: "Conception collaborative d'un portail web citoyen responsive, bilingue, facilitant l'accès aux démarches administratives et aux suggestions.",
      description_ar: "تصميم تشاركي لبوابة بلدية تفاعلية ثنائية اللغة تسهل الوصول للخدمات ومتابعة مقترحات المواطنين.",
      date_lancement: "2026",
      echeance: "2026",
      zone_geographique: "Territoire communal global",
      partenaires: "Commune de Tataouine Sud / PNUD Tunisie / Jeunesse locale",
      budget_estime: "[DONNÉE À VALIDER PAR LA COMMUNE]",
      progression: 85,
      statut_validation: "valide",
      image: "assets/images/ksar_ouled_soltane.jpg"
    }
  ],

  actualites: [
    {
      id: "actu-001",
      titre_fr: "Lancement officiel de la consultation citoyenne pour le budget participatif",
      titre_ar: "الانطلاق الرسمي للاستشارة المواطنية للميزانية التشاركية",
      categorie_fr: "Participation Citoyenne",
      categorie_ar: "المشاركة المواطنية",
      description_fr: "Les habitants de tous les arrondissements sont conviés aux réunions de concertation de quartier pour définir les priorités d'investissement.",
      description_ar: "دعوة متساكني كافة العمادات لحضور الجلسات التشاركية لتحديد أولويات المشاريع التنموية بالبلدية.",
      date: "2026-10-15",
      lieu_fr: "Salle des réunions de l'Hôtel de Ville",
      lieu_ar: "قاعة الاجتماعات بدار البلدية",
      contact_public: "democratie.locale@tataouinesud.tn [DONNÉE À VALIDER]",
      statut_validation: "valide"
    },
    {
      id: "actu-002",
      titre_fr: "Campagne municipale de propreté et d'embellissement urbain",
      titre_ar: "حملة بلدية موسعة للنظافة والعناية بالبيئة والجمالية الحضرية",
      categorie_fr: "Environnement",
      categorie_ar: "البيئة والنظافة",
      description_fr: "Opération collective mobilisant les services techniques municipaux, les associations locales et les bénévoles.",
      description_ar: "حملة ميدانية كبرى تجمع المصالح الفنية البلدية، الجمعيات الناشطة والمتطوعين لنظافة الأحياء.",
      date: "2026-11-05",
      lieu_fr: "Arrondissement Maztouria et El Ghorghar",
      lieu_ar: "عمادة مزطورة والغرغار",
      contact_public: "services.techniques@tataouinesud.tn [DONNÉE À VALIDER]",
      statut_validation: "valide"
    },
    {
      id: "actu-003",
      titre_fr: "Atelier pratique : Valorisation des produits du terroir et artisanat oasien",
      titre_ar: "ورشة عمل: تثمين المنتجات المحلية والصناعات التقليدية الواحية",
      categorie_fr: "Économie Locale",
      categorie_ar: "الاقتصاد المحلي",
      description_fr: "Session de renforcement des capacités au profit des artisanes et jeunes porteurs de micro-projets de la région.",
      description_ar: "دورة تدريبية لدعم قدرات الحرفيات والشباب حاملي المبادرات الاقتصادية بالمنطقة.",
      date: "2026-12-02",
      lieu_fr: "Maison des Jeunes de Tataouine Sud",
      lieu_ar: "دار الشباب بتطاوين الجنوبية",
      contact_public: "[DONNÉE À VALIDER PAR LA COMMUNE]",
      statut_validation: "a_verifier"
    }
  ],

  associations: [
    {
      id: "assoc-001",
      titre_fr: "Association Jeunesse et Développement de Tataouine Sud",
      titre_ar: "جمعية الشباب والتنمية بتطاوين الجنوبية",
      categorie_fr: "Jeunesse et Entrepreneuriat",
      categorie_ar: "الشباب وريادة الأعمال",
      description_fr: "Encadrement des jeunes diplômés, formation aux compétences numériques et soutien aux micro-initiatives économiques.",
      description_ar: "تأطير أصحاب الشهادات العليا، التدريب على المهارات الرقمية ومساندة المشاريع الصغرى.",
      date_creation: "2018",
      lieu: "Cité Ennour, Tataouine Sud",
      contact_public: "contact.ajdts@email.tn [DONNÉE À VALIDER]",
      statut_validation: "valide"
    },
    {
      id: "assoc-002",
      titre_fr: "Association de Sauvegarde du Patrimoine et des Ksour",
      titre_ar: "جمعية صيانة التراث والقصور الصحراوية",
      categorie_fr: "Culture et Patrimoine",
      categorie_ar: "الثقافة والتراث",
      description_fr: "Mise en valeur des sites historiques, organisation de circuits guidés et inventaire du patrimoine matériel et immatériel.",
      description_ar: "تثمين المعالم التاريخية، تنظيم المسالك السياحية وجرد التراث المادي واللامادي بالجنوب.",
      date_creation: "2015",
      lieu: "Centre-Ville, Tataouine Sud",
      contact_public: "patrimoine.tatsud@email.tn [DONNÉE À VALIDER]",
      statut_validation: "valide"
    },
    {
      id: "assoc-003",
      titre_fr: "Association Femme Rurale et Développement Durable",
      titre_ar: "جمعية المرأة الريفية والتنمية المستدامة",
      categorie_fr: "Développement Rural",
      categorie_ar: "التنمية الريفية",
      description_fr: "Appui à l'autonomisation économique des artisanes, commercialisation des produits du terroir et valorisation du tissage.",
      description_ar: "دعم التمكين الاقتصادي للحرفيات، تسويق منتجات التراث وتثمين صناعة النسيج التقليدي.",
      date_creation: "2020",
      lieu: "Maztouria, Délégation Tataouine Sud",
      contact_public: "[DONNÉE À VALIDER PAR LA COMMUNE]",
      statut_validation: "valide"
    },
    {
      id: "assoc-004",
      titre_fr: "Club Sportif Municipal de Tataouine Sud",
      titre_ar: "النادي الرياضي البلدي بتطاوين الجنوبية",
      categorie_fr: "Sport et Loisirs",
      categorie_ar: "الرياضة والأنشطة الشبابية",
      description_fr: "Formation sportive pour enfants et jeunes (athlétisme, handball, football de quartier) et organisation de tournois scolaires.",
      description_ar: "تأطير وتدريب الناشئة (ألعاب القوى، كرة اليد، كرة القدم) وتنظيم الدورات المدرسية.",
      date_creation: "2012",
      lieu: "Complexe Sportif Municipal",
      contact_public: "[DONNÉE À VALIDER PAR LA COMMUNE]",
      statut_validation: "a_verifier"
    },
    {
      id: "assoc-005",
      titre_fr: "Association Environnement et Éco-Citoyenneté",
      titre_ar: "جمعية البيئة والمواطنة الإيكولوجية",
      categorie_fr: "Environnement",
      categorie_ar: "البيئة والمحيط",
      description_fr: "Campagnes régulières de reboisement, sensibilisation au tri sélectif et valorisation du compostage participatif.",
      description_ar: "حملات تشجير دورية، التوعية بفرز النفايات وتثمين التسميد العضوي التشاركي.",
      date_creation: "2022",
      lieu: "El Ghorghar",
      contact_public: "contact.eco.tsud@email.tn [DONNÉE À VALIDER]",
      statut_validation: "valide"
    }
  ]
};
